import Ionicons from '@expo/vector-icons/Ionicons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { type ComponentRef, type ReactNode, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';

import { Press } from '@/components/Press';
import { RecipeView } from '@/components/RecipeView';
import { RichText } from '@/components/RichText';
import { DotPot } from '@/components/dots';
import { Glass } from '@/components/Glass';
import { useBarSpace } from '@/components/TabBar';
import { Button, confirm, Group, IconButton, type IconName, ScreenTitle, Txt, useKeyboardOpen } from '@/components/ui';
import type { Activity, ChatMessage } from '@/lib/ai';
import {
  imageData,
  messagesStore,
  newChat,
  requestReply,
  sendMessage,
  STATE_TAG,
  stopReply,
  useLive,
} from '@/lib/chat';
import { settingsStore } from '@/lib/kitchen';
import { seesPhotos } from '@/lib/providers/catalog';
import { useTheme } from '@/lib/theme';
import { recipeSchema } from '@/lib/tools';

const MAX_PHOTOS = 3;

const IDEAS: { icon: IconName; text: string }[] = [
  { icon: 'restaurant-outline', text: 'Что приготовить на ужин за 30 минут?' },
  { icon: 'nutrition-outline', text: 'Есть курица, рис и морковь. Что из этого сделать?' },
  { icon: 'cart-outline', text: 'Составь список покупок для борща на 6 порций' },
  { icon: 'timer-outline', text: 'Поставь таймер на 10 минут для пасты' },
];

const ACTIVITY: Record<string, string> = {
  show_recipe: 'Составляю рецепт…',
  add_to_shopping_list: 'Пишу список покупок…',
  remove_from_shopping_list: 'Убираю из списка…',
  start_timer: 'Ставлю таймер…',
  cancel_timer: 'Отменяю таймер…',
  get_saved_recipe: 'Открываю рецепт…',
};
const activityText = (a: Activity) =>
  typeof a === 'object'
    ? (ACTIVITY[a.tool] ?? 'Работаю…')
    : a === 'switching'
      ? 'Модель перегружена, пробую другую…'
      : 'Думаю…';

/** Сжимает фото: нейросети хватает 1280 точек, а запрос получается быстрее и дешевле. */
async function preparePhoto(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1280) {
    context.resize(asset.width >= asset.height ? { width: 1280 } : { height: 1280 });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  if (!result.base64) throw new Error('Пустое фото');
  return result.base64.replace(/^data:[^,]*,/, '');
}

function ActionNote({ icon, text, href }: { icon: IconName; text: string; href: '/shopping' | '/timers' }) {
  const t = useTheme();
  return (
    <Press
      accessibilityRole="link"
      onPress={() => router.navigate(href)}
      style={[styles.note, { backgroundColor: t.tint }]}
    >
      <Ionicons name={icon} size={18} color={t.ink} />
      <Txt kind="note" style={{ flexShrink: 1 }}>
        {text}
      </Txt>
      <Ionicons name="chevron-forward" size={16} color={t.muted} />
    </Press>
  );
}

function Message({ message, failed }: { message: ChatMessage; failed: Set<string> }) {
  const t = useTheme();
  if (typeof message.content === 'string' || !message.content) return null;
  if (message.role === 'user') {
    const texts = message.content.filter((b) => b.type === 'text').filter((b) => !b.text.startsWith(STATE_TAG));
    const photos = message.content.flatMap((b) =>
      b.type === 'image' && b.source.type === 'base64' ? [b.source.data] : [],
    );
    if (!texts.length && !photos.length) return null;
    return (
      <View style={styles.mine}>
        {photos.map((ref) => (
          <Image
            key={ref}
            accessibilityLabel="Ваше фото"
            source={{ uri: `data:image/jpeg;base64,${imageData(ref)}` }}
            style={styles.photo}
          />
        ))}
        {texts.map((b, i) => (
          <View key={i} style={[styles.bubble, { backgroundColor: t.primary }]}>
            <Txt selectable color={t.onPrimary}>
              {b.text}
            </Txt>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      {message.content.map((block, index) => {
        if (block.type === 'text' && block.text.trim()) return <RichText key={index} text={block.text} />;
        if (block.type !== 'tool_use' || failed.has(block.id)) return null;
        if (block.name === 'show_recipe') {
          const recipe = recipeSchema.safeParse(block.input);
          return recipe.success ? <RecipeView key={block.id} card recipe={recipe.data} /> : null;
        }
        if (block.name === 'add_to_shopping_list')
          return <ActionNote key={block.id} icon="cart" text="Добавлено в список покупок" href="/shopping" />;
        if (block.name === 'start_timer') {
          const { label } = block.input as { label: string };
          return <ActionNote key={block.id} icon="timer" text={`Таймер запущен: ${label}`} href="/timers" />;
        }
        return null;
      })}
    </View>
  );
}

function Composer({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme();
  if (t.look === 'ios') return <Glass style={style}>{children}</Glass>;
  return <View style={[style, { backgroundColor: t.surface }]}>{children}</View>;
}

export default function ChatScreen() {
  const t = useTheme();
  const barSpace = useBarSpace();
  const keyboard = useKeyboardOpen();
  const messages = messagesStore.use();
  const live = useLive();
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Не утаскиваем вниз того, кто листает переписку выше.
  const pinned = useRef(true);

  const failed = useMemo(() => {
    const ids = new Set<string>();
    for (const m of messages) {
      if (m.role !== 'user' || typeof m.content === 'string') continue;
      for (const b of m.content) if (b.type === 'tool_result' && b.is_error) ids.add(b.tool_use_id);
    }
    return ids;
  }, [messages]);

  const send = (value: string) => {
    pinned.current = true;
    if (!sendMessage(value, photos)) return;
    setText('');
    setPhotos([]);
  };

  const addPhoto = async (source: 'camera' | 'library') => {
    const { provider, models } = settingsStore.get();
    if (!seesPhotos(provider, models[provider])) {
      Alert.alert('Эта модель не видит фото', 'Выберите другую модель в разделе «Профиль».');
      return;
    }
    try {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        Alert.alert('Нет доступа к камере', 'Разрешите камеру для Cooking в настройках телефона.');
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images' })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: 'images',
              allowsMultipleSelection: true,
              selectionLimit: MAX_PHOTOS - photos.length,
            });
      if (result.canceled) return;
      const ready = await Promise.all(result.assets.map(preparePhoto));
      setPhotos((list) => [...list, ...ready].slice(0, MAX_PHOTOS));
    } catch (error) {
      console.warn(error);
      Alert.alert('Не получилось добавить фото', 'Попробуйте другое изображение.');
    }
  };

  // После карточки рецепта последним идёт результат инструмента: это законченный ответ, а не сбой.
  const last = messages.at(-1);
  const answered = Array.isArray(last?.content) && last.content.some((b) => b.type === 'tool_result');
  const canRetry = !live.busy && last?.role === 'user' && (!answered || live.error !== null);
  const canSend = text.trim().length > 0 || photos.length > 0;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: t.background }}>
      <ScreenTitle title="Cooking">
        {messages.length > 0 && (
          <IconButton
            icon="create-outline"
            label="Новый чат"
            onPress={() =>
              confirm(
                'Начать новый чат?',
                'Переписка удалится. Рецепты, покупки и таймеры останутся.',
                'Начать',
                newChat,
              )
            }
          />
        )}
      </ScreenTitle>

      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={styles.list}
        scrollEventThrottle={64}
        onScroll={({ nativeEvent: e }) => {
          pinned.current = e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 80;
        }}
        onContentSizeChange={() =>
          messages.length > 0 && pinned.current && scroll.current?.scrollToEnd({ animated: false })
        }
      >
        {messages.length === 0 && (
          <View style={{ gap: 10 }}>
            {t.look === 'nothing' && (
              <View style={[styles.pot, { backgroundColor: t.surface, borderRadius: t.radius }]}>
                <DotPot />
              </View>
            )}
            <Txt kind="title" style={{ paddingHorizontal: 4, marginTop: 6 }}>
              Что готовим сегодня?
            </Txt>
            <Txt color={t.muted} style={{ paddingHorizontal: 4, marginBottom: 6 }}>
              Спросите рецепт, пришлите фото холодильника или готового блюда.
            </Txt>
            <Group>
              {IDEAS.map((idea) => (
                <Press
                  key={idea.text}
                  accessibilityRole="button"
                  onPress={() => send(idea.text)}
                  style={({ pressed }) => [styles.idea, pressed && { backgroundColor: t.tint }]}
                >
                  <Ionicons name={idea.icon} size={22} color={t.ink} />
                  <Txt style={{ flex: 1 }}>{idea.text}</Txt>
                </Press>
              ))}
            </Group>
          </View>
        )}
        {messages.map((message, index) => (
          <Message key={index} message={message} failed={failed} />
        ))}
        {live.text !== '' && <RichText text={live.text} />}
        {live.busy && live.activity !== 'writing' && (
          <View style={styles.status}>
            <ActivityIndicator color={t.ink} />
            <Txt kind="label" color={t.muted}>
              {activityText(live.activity)}
            </Txt>
          </View>
        )}
        {live.error && (
          <Txt accessibilityRole="alert" color={t.accent}>
            {live.error}
          </Txt>
        )}
        {canRetry && (
          <View style={{ flexDirection: 'row' }}>
            <Button kind="soft" icon="refresh" title="Повторить" onPress={() => void requestReply()} />
          </View>
        )}
      </ScrollView>

      {photos.length > 0 && (
        <View style={styles.previews}>
          {photos.map((data, index) => (
            <Press
              key={index}
              accessibilityRole="button"
              accessibilityLabel="Убрать фото"
              onPress={() => setPhotos((list) => list.filter((_, i) => i !== index))}
            >
              <Image source={{ uri: `data:image/jpeg;base64,${data}` }} style={styles.preview} />
              <View style={[styles.remove, { backgroundColor: t.text }]}>
                <Ionicons name="close" size={14} color={t.background} />
              </View>
            </Press>
          ))}
        </View>
      )}

      <Composer style={[styles.composer, { marginBottom: keyboard ? 8 : barSpace || 10 }]}>
        <IconButton
          icon="camera-outline"
          label="Сфотографировать"
          disabled={photos.length >= MAX_PHOTOS}
          onPress={() => void addPhoto('camera')}
        />
        <IconButton
          icon="image-outline"
          label="Выбрать фото"
          disabled={photos.length >= MAX_PHOTOS}
          onPress={() => void addPhoto('library')}
        />
        <TextInput
          multiline
          value={text}
          onChangeText={setText}
          placeholder="Спросите о еде"
          placeholderTextColor={t.muted}
          style={[styles.input, t.font.body, { color: t.text, lineHeight: undefined }]}
        />
        {live.busy ? (
          <IconButton icon="stop" label="Остановить" color={t.onPrimary} background={t.primary} onPress={stopReply} />
        ) : (
          <IconButton
            icon="arrow-up"
            label="Отправить"
            color={t.onPrimary}
            background={t.primary}
            disabled={!canSend}
            onPress={() => send(text)}
          />
        )}
      </Composer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 16, flexGrow: 1 },
  pot: { alignItems: 'center', paddingVertical: 28 },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  mine: { alignItems: 'flex-end', gap: 6 },
  bubble: { maxWidth: '85%', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10 },
  photo: { width: 220, height: 220, borderRadius: 18 },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 22,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  previews: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  preview: { width: 64, height: 64, borderRadius: 12 },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginHorizontal: 16,
    marginTop: 4,
    padding: 4,
    borderRadius: 26,
  },
  input: {
    flex: 1,
    minWidth: 0,
    maxHeight: 130,
    minHeight: 44,
    paddingHorizontal: 6,
    paddingTop: 11,
    paddingBottom: 11,
  },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Press } from '@/components/Press';
import { ScenePicker } from '@/components/ScenePicker';
import { useBarSpace } from '@/components/TabBar';
import { Button, confirm, Group, ScreenTitle, Segments, Stepper, Txt } from '@/components/ui';
import { createProvider, describeError } from '@/lib/ai';
import { hasReplies, newChat, streamingFetch } from '@/lib/chat';
import { type Settings, settingsStore } from '@/lib/kitchen';
import { joinKey, PROVIDER_IDS, type ProviderId, PROVIDERS } from '@/lib/providers/catalog';
import { makeColors, type PaletteId, PALETTES } from '@/lib/palette';
import { deleteApiKey, loadApiKey, saveApiKey } from '@/lib/secret';
import { useTheme } from '@/lib/theme';
import { plural } from '@/lib/units';

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Txt kind="label" color={t.muted} style={{ paddingHorizontal: 16 }}>
        {title}
      </Txt>
      {children}
      {hint && (
        <Txt kind="note" color={t.muted} style={{ paddingHorizontal: 16 }}>
          {hint}
        </Txt>
      )}
    </View>
  );
}

/** Кружки с цветами палитры; название выбранной написано над ними. */
function PalettePicker({ value, onChange }: { value: PaletteId; onChange: (id: PaletteId) => void }) {
  const t = useTheme();
  const look = t.look === 'android' ? 'android' : 'ios';
  return (
    <View style={{ backgroundColor: t.surface, borderRadius: t.radius, padding: 14, gap: 10 }}>
      <Txt>{PALETTES.find((p) => p.id === value)?.title}</Txt>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Палитра"
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
      >
        {PALETTES.map(({ id, title }) => {
          const c = makeColors(look, id, t.dark);
          const selected = id === value;
          return (
            <Press
              key={id}
              accessibilityRole="radio"
              haptic="select"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={title}
              onPress={() => onChange(id)}
              style={[styles.swatch, { borderColor: selected ? t.text : 'transparent' }]}
            >
              <View style={[styles.swatchFill, { borderColor: t.border }]}>
                <View style={{ flex: 1, backgroundColor: id === 'mono' ? '#111111' : c.primary }} />
                <View style={{ flex: 1 }}>
                  <View style={{ flex: 1, backgroundColor: id === 'mono' ? '#FFFFFF' : c.tint }} />
                  <View style={{ flex: 1, backgroundColor: id === 'mono' ? c.accent : c.ink }} />
                </View>
              </View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

function ApiKey({ provider }: { provider: ProviderId }) {
  const t = useTheme();
  const info = PROVIDERS[provider];
  const [stored, setStored] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadApiKey(provider).then(setStored, () => setError('Не удалось прочитать ключ. Введите его заново.'));
  }, [provider]);

  const save = async () => {
    const key = info.folder ? joinKey(folder, draft) : draft.trim();
    setBusy(true);
    setError(null);
    try {
      await createProvider(provider, key, streamingFetch).check();
      await saveApiKey(provider, key);
      setStored(key);
      setDraft('');
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  if (stored) {
    return (
      <Section
        title={`Ключ ${info.nameOf ?? info.name}`}
        hint={`Хранится в защищённом хранилище телефона и отправляется только в ${info.company}.`}
      >
        <View style={[styles.box, styles.row, { backgroundColor: t.surface }]}>
          <Ionicons name="checkmark-circle" size={22} color={t.ink} />
          <Txt style={{ flex: 1 }}>Подключён, …{stored.slice(-4)}</Txt>
          <Button
            kind="soft"
            title="Удалить"
            onPress={() =>
              confirm('Удалить ключ?', 'Помощник перестанет отвечать, пока вы не добавите новый.', 'Удалить', () => {
                void deleteApiKey(provider).then(() => setStored(null));
              })
            }
          />
        </View>
      </Section>
    );
  }
  return (
    <Section
      title={`Ключ ${info.nameOf ?? info.name}`}
      hint={
        info.keyHint ??
        `Ключ создаётся на сайте ${info.company}. Запросы оплачиваются с баланса этого аккаунта; подписка на чат ключ не заменяет.`
      }
    >
      <TextInput
        value={draft}
        onChangeText={setDraft}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={info.keyPlaceholder}
        placeholderTextColor={t.muted}
        accessibilityLabel={`Ключ ${info.nameOf ?? info.name}`}
        style={[t.font.body, styles.box, { backgroundColor: t.surface, color: t.text }]}
      />
      {info.folder && (
        <TextInput
          value={folder}
          onChangeText={setFolder}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Идентификатор каталога, b1g…"
          placeholderTextColor={t.muted}
          accessibilityLabel="Идентификатор каталога"
          style={[t.font.body, styles.box, { backgroundColor: t.surface, color: t.text }]}
        />
      )}
      {error && (
        <Txt accessibilityRole="alert" color={t.accent}>
          {error}
        </Txt>
      )}
      <View style={styles.row}>
        <Button
          grow
          title={busy ? 'Проверяю…' : 'Сохранить'}
          disabled={busy || !draft.trim() || (info.folder && !folder.trim())}
          onPress={() => void save()}
        />
        <Button grow kind="soft" title="Получить ключ" onPress={() => void Linking.openURL(info.keyUrl)} />
      </View>
    </Section>
  );
}

const ON_OFF: { value: 'on' | 'off'; title: string }[] = [
  { value: 'on', title: 'Вкл' },
  { value: 'off', title: 'Выкл' },
];

export default function SettingsScreen() {
  const t = useTheme();
  const barSpace = useBarSpace();
  const settings = settingsStore.use();
  const update = (change: Partial<Settings>) => settingsStore.set((s) => ({ ...s, ...change }));
  const { provider } = settings;
  const switchAi = (change: Partial<Pick<Settings, 'provider' | 'models'>>) => {
    const next = { ...settings, ...change };
    if (next.provider === provider && next.models[provider] === settings.models[provider]) return;
    if (!hasReplies()) return update(change);
    confirm('Сменить модель?', 'Начнётся новый чат. Рецепты, покупки и таймеры останутся.', 'Сменить', () => {
      newChat();
      update(change);
    });
  };
  const field = [t.font.body, styles.box, styles.area, { backgroundColor: t.surface, color: t.text }];

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: barSpace + 16 }}>
        <ScreenTitle title="Профиль" />
        <View style={{ paddingHorizontal: 16, gap: t.gap }}>
          <Section title="Оформление">
            <Segments
              label="Стиль"
              value={settings.look}
              options={[
                { value: 'ios', title: 'iOS' },
                { value: 'android', title: 'Android' },
                { value: 'nothing', title: 'Nothing' },
              ]}
              onChange={(look) => update({ look })}
            />
            <Segments
              label="Тема"
              value={settings.scheme}
              options={[
                { value: 'system', title: 'Как в системе' },
                { value: 'light', title: 'Светлая' },
                { value: 'dark', title: 'Тёмная' },
              ]}
              onChange={(scheme) => update({ scheme })}
            />
            {settings.look !== 'nothing' && (
              <PalettePicker value={settings.palette} onChange={(palette) => update({ palette })} />
            )}
          </Section>
          <Section
            title="Картинка у рецептов"
            hint="Подойдёт гифка или обычная картинка до 30 МБ. Своя картинка хранится только в телефоне."
          >
            <ScenePicker />
          </Section>
          <Section
            title="Анимации"
            hint="Котик, переходы между экранами и кнопки. Работают, даже если в телефоне анимации отключены."
          >
            <Segments
              label="Анимации"
              value={settings.motion ? 'on' : 'off'}
              options={ON_OFF}
              onChange={(value) => update({ motion: value === 'on' })}
            />
          </Section>
          <Section
            title="Виброотклик"
            hint="Если вибрации нет, проверьте в телефоне режим энергосбережения и вибрацию при касании: там она отключается для всех приложений."
          >
            <Segments
              label="Виброотклик"
              value={settings.haptics ? 'on' : 'off'}
              options={ON_OFF}
              onChange={(value) => update({ haptics: value === 'on' })}
            />
          </Section>
          <Section title="Нейросеть">
            {[PROVIDER_IDS.slice(0, 3), PROVIDER_IDS.slice(3)].map((row) => (
              <Segments
                key={row[0]}
                label="Нейросеть"
                value={provider}
                options={row.map((id) => ({ value: id, title: PROVIDERS[id].name }))}
                onChange={(id) => switchAi({ provider: id })}
              />
            ))}
          </Section>
          <ApiKey key={provider} provider={provider} />
          <Section title="Модель">
            <Group>
              {PROVIDERS[provider].models.map((model) => {
                const selected = settings.models[provider] === model.id;
                return (
                  <Press
                    key={model.id}
                    accessibilityRole="radio"
                    haptic="select"
                    accessibilityState={{ checked: selected }}
                    onPress={() => switchAi({ models: { ...settings.models, [provider]: model.id } })}
                    style={[styles.row, { paddingHorizontal: 16, minHeight: 56 }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Txt>{model.name}</Txt>
                      <Txt kind="note" color={t.muted}>
                        {model.note}
                      </Txt>
                    </View>
                    {selected && (
                      <Ionicons name="checkmark" size={22} color={t.look === 'nothing' ? t.accent : t.ink} />
                    )}
                  </Press>
                );
              })}
            </Group>
          </Section>
          <Section
            title="Аллергии и запреты"
            hint="Помощник учитывает это в каждом ответе, но всегда проверяйте состав на упаковке."
          >
            <TextInput
              multiline
              value={settings.allergies}
              onChangeText={(allergies) => update({ allergies })}
              placeholder="Например: арахис, креветки"
              placeholderTextColor={t.muted}
              accessibilityLabel="Аллергии и запреты"
              style={field}
            />
          </Section>
          <Section title="Вкусы и кухня">
            <TextInput
              multiline
              value={settings.preferences}
              onChangeText={(preferences) => update({ preferences })}
              placeholder="Например: без острого, есть духовка и мультиварка"
              placeholderTextColor={t.muted}
              accessibilityLabel="Вкусы и кухня"
              style={field}
            />
          </Section>
          <Section title="Обычно готовлю на">
            <Stepper
              value={settings.servings}
              onChange={(servings) => update({ servings })}
              label={plural(settings.servings, 'порцию', 'порции', 'порций')}
            />
          </Section>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  swatch: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, padding: 3 },
  swatchFill: {
    flex: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  box: { borderRadius: 22, padding: 16, lineHeight: undefined },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  area: { minHeight: 76, textAlignVertical: 'top' },
});

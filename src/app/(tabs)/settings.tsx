import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useBarSpace } from '@/components/TabBar';
import { Button, confirm, Group, ScreenTitle, Segments, Stepper, Txt } from '@/components/ui';
import { createProvider, describeError } from '@/lib/ai';
import { hasReplies, newChat, streamingFetch } from '@/lib/chat';
import { type Settings, settingsStore } from '@/lib/kitchen';
import { PROVIDER_IDS, type ProviderId, PROVIDERS } from '@/lib/providers/catalog';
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

function ApiKey({ provider }: { provider: ProviderId }) {
  const t = useTheme();
  const info = PROVIDERS[provider];
  const [stored, setStored] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadApiKey(provider).then(setStored, () => setError('Не удалось прочитать ключ. Введите его заново.'));
  }, [provider]);

  const save = async () => {
    const key = draft.trim();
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
        title={`Ключ ${info.name}`}
        hint={`Хранится в защищённом хранилище телефона и отправляется только в ${info.company}.`}
      >
        <View style={[styles.box, styles.row, { backgroundColor: t.surface }]}>
          <Ionicons name="checkmark-circle" size={22} color={t.primary} />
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
      title={`Ключ ${info.name}`}
      hint={`Ключ создаётся на сайте ${info.company}. Запросы оплачиваются с баланса этого аккаунта; подписка на чат ключ не заменяет.`}
    >
      <TextInput
        value={draft}
        onChangeText={setDraft}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={info.keyPlaceholder}
        placeholderTextColor={t.muted}
        accessibilityLabel={`Ключ ${info.name}`}
        style={[t.font.body, styles.box, { backgroundColor: t.surface, color: t.text }]}
      />
      {error && (
        <Txt accessibilityRole="alert" color={t.accent}>
          {error}
        </Txt>
      )}
      <View style={styles.row}>
        <Button
          grow
          title={busy ? 'Проверяю…' : 'Сохранить'}
          disabled={busy || !draft.trim()}
          onPress={() => void save()}
        />
        <Button grow kind="soft" title="Получить ключ" onPress={() => void Linking.openURL(info.keyUrl)} />
      </View>
    </Section>
  );
}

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
          </Section>
          <Section title="Нейросеть">
            <Segments
              label="Нейросеть"
              value={provider}
              options={PROVIDER_IDS.map((id) => ({ value: id, title: PROVIDERS[id].name }))}
              onChange={(id) => switchAi({ provider: id })}
            />
          </Section>
          <ApiKey key={provider} provider={provider} />
          <Section title="Модель">
            <Group>
              {PROVIDERS[provider].models.map((model) => {
                const selected = settings.models[provider] === model.id;
                return (
                  <Pressable
                    key={model.id}
                    accessibilityRole="radio"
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
                      <Ionicons name="checkmark" size={22} color={t.look === 'ios' ? t.primary : t.accent} />
                    )}
                  </Pressable>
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
  box: { borderRadius: 22, padding: 16, lineHeight: undefined },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  area: { minHeight: 76, textAlignVertical: 'top' },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, confirm, Stepper } from '@/components/ui';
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
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{title}</Text>
      {children}
      {hint && <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{hint}</Text>}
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
      <Section title={`Ключ ${info.name}`} hint={`Хранится в защищённом хранилище телефона и отправляется только в ${info.company}.`}>
        <View style={[styles.box, styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Ionicons name="checkmark-circle" size={22} color={t.primary} />
          <Text style={{ color: t.text, fontSize: 16, flex: 1 }}>Подключён, …{stored.slice(-4)}</Text>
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
    <Section title={`Ключ ${info.name}`} hint={`Ключ создаётся на сайте ${info.company}. Запросы оплачиваются с баланса этого аккаунта; подписка на чат ключ не заменяет.`}>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={info.keyPlaceholder}
        placeholderTextColor={t.muted}
        accessibilityLabel={`Ключ ${info.name}`}
        style={[styles.box, { backgroundColor: t.surface, borderColor: t.border, color: t.text }]}
      />
      {error && <Text accessibilityRole="alert" style={{ color: t.accent, fontSize: 15 }}>{error}</Text>}
      <View style={styles.row}>
        <Button grow title={busy ? 'Проверяю…' : 'Сохранить'} disabled={busy || !draft.trim()} onPress={() => void save()} />
        <Button grow kind="soft" title="Получить ключ" onPress={() => void Linking.openURL(info.keyUrl)} />
      </View>
    </Section>
  );
}

export default function SettingsScreen() {
  const t = useTheme();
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
  const field = [styles.box, styles.area, { backgroundColor: t.surface, borderColor: t.border, color: t.text }];

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={100} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 26 }}>
        <Section title="Нейросеть">
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {PROVIDER_IDS.map((id) => (
              <Button
                key={id}
                grow
                kind={id === provider ? 'primary' : 'soft'}
                title={PROVIDERS[id].name}
                onPress={() => switchAi({ provider: id })}
              />
            ))}
          </View>
        </Section>
        <ApiKey key={provider} provider={provider} />
        <Section title="Модель">
          {PROVIDERS[provider].models.map((model) => {
            const selected = settings.models[provider] === model.id;
            return (
              <Pressable
                key={model.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => switchAi({ models: { ...settings.models, [provider]: model.id } })}
                style={[styles.box, styles.row, { backgroundColor: t.surface, borderColor: selected ? t.primary : t.border }]}
              >
                <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? t.primary : t.muted} />
                <Text style={{ color: t.text, fontSize: 16, flex: 1 }}>
                  {model.name}
                  <Text style={{ color: t.muted }}> · {model.note}</Text>
                </Text>
              </Pressable>
            );
          })}
        </Section>
        <Section title="Аллергии и запреты" hint="Помощник учитывает это в каждом ответе, но всегда проверяйте состав на упаковке.">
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  area: { minHeight: 76, textAlignVertical: 'top' },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, confirm, Stepper } from '@/components/ui';
import { checkApiKey, createClient, describeError } from '@/lib/ai';
import { streamingFetch } from '@/lib/chat';
import { MODELS, type Settings, settingsStore } from '@/lib/kitchen';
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

function ApiKey() {
  const t = useTheme();
  const [stored, setStored] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadApiKey().then(setStored, () => setError('Не удалось прочитать ключ. Введите его заново.'));
  }, []);

  const save = async () => {
    const key = draft.trim();
    setBusy(true);
    setError(null);
    try {
      await checkApiKey(createClient(key, streamingFetch), settingsStore.get().model);
      await saveApiKey(key);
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
      <Section title="Ключ нейросети" hint="Хранится в защищённом хранилище телефона и отправляется только в Anthropic.">
        <View style={[styles.box, styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Ionicons name="checkmark-circle" size={22} color={t.primary} />
          <Text style={{ color: t.text, fontSize: 16, flex: 1 }}>Подключён, …{stored.slice(-4)}</Text>
          <Button
            kind="soft"
            title="Удалить"
            onPress={() =>
              confirm('Удалить ключ?', 'Помощник перестанет отвечать, пока вы не добавите новый.', 'Удалить', () => {
                void deleteApiKey().then(() => setStored(null));
              })
            }
          />
        </View>
      </Section>
    );
  }
  return (
    <Section title="Ключ нейросети" hint="Ключ создаётся в консоли Anthropic. Запросы оплачиваются с баланса этого аккаунта.">
      <TextInput
        value={draft}
        onChangeText={setDraft}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="sk-ant-…"
        placeholderTextColor={t.muted}
        accessibilityLabel="Ключ Anthropic"
        style={[styles.box, { backgroundColor: t.surface, borderColor: t.border, color: t.text }]}
      />
      {error && <Text accessibilityRole="alert" style={{ color: t.accent, fontSize: 15 }}>{error}</Text>}
      <View style={styles.row}>
        <Button grow title={busy ? 'Проверяю…' : 'Сохранить'} disabled={busy || !draft.trim()} onPress={() => void save()} />
        <Button grow kind="soft" title="Получить ключ" onPress={() => void Linking.openURL('https://platform.claude.com/settings/keys')} />
      </View>
    </Section>
  );
}

export default function SettingsScreen() {
  const t = useTheme();
  const settings = settingsStore.use();
  const update = (change: Partial<Settings>) => settingsStore.set((s) => ({ ...s, ...change }));
  const field = [styles.box, styles.area, { backgroundColor: t.surface, borderColor: t.border, color: t.text }];

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={100} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 26 }}>
        <ApiKey />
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
        <Section title="Модель">
          {MODELS.map((model) => {
            const selected = settings.model === model.id;
            return (
              <Pressable
                key={model.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => update({ model: model.id })}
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  area: { minHeight: 76, textAlignVertical: 'top' },
});

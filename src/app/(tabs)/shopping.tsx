import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';

import { Press } from '@/components/Press';
import { useBarSpace } from '@/components/TabBar';
import { Button, confirm, Empty, Group, IconButton, ScreenTitle, Txt, useKeyboardOpen } from '@/components/ui';
import { addToShopping, removeBought, shoppingStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatAmount } from '@/lib/units';

export default function ShoppingScreen() {
  const t = useTheme();
  const barSpace = useBarSpace();
  const keyboard = useKeyboardOpen();
  const items = shoppingStore.use();
  const [name, setName] = useState('');
  const sorted = [...items].sort((a, b) => Number(a.checked) - Number(b.checked));
  const remaining = items.filter((i) => !i.checked);
  const amount = (i: (typeof items)[number]) => (i.amount === null && !i.unit ? '' : formatAmount(i.amount, i.unit));

  const add = () => {
    if (!name.trim()) return;
    addToShopping([{ name, amount: null, unit: '' }]);
    setName('');
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }}>
        <ScreenTitle title="Покупки" />
        <View style={[styles.add, { backgroundColor: t.surface }]}>
          <TextInput
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
            submitBehavior="submit"
            returnKeyType="done"
            placeholder="Добавить продукт"
            placeholderTextColor={t.muted}
            style={[t.font.body, styles.input, { color: t.text }]}
          />
          <IconButton icon="add" label="Добавить" disabled={!name.trim()} onPress={add} />
        </View>
        {items.length === 0 ? (
          <Empty
            icon="cart-outline"
            title="Список пуст"
            text="Добавьте продукт сами или попросите помощника составить список для блюда."
          />
        ) : (
          <Group style={{ marginHorizontal: 16 }}>
            {sorted.map((item) => (
              <View key={item.id} style={styles.item}>
                <Press
                  accessibilityRole="checkbox"
                  haptic="select"
                  accessibilityState={{ checked: item.checked }}
                  style={styles.check}
                  onPress={() =>
                    shoppingStore.set((list) => list.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))
                  }
                >
                  <Ionicons
                    name={item.checked ? 'checkmark-circle' : 'ellipse-outline'}
                    size={25}
                    color={item.checked ? t.ink : t.muted}
                  />
                  <Txt
                    color={item.checked ? t.muted : t.text}
                    style={{ flex: 1, textDecorationLine: item.checked ? 'line-through' : 'none' }}
                  >
                    {item.name}
                  </Txt>
                  <Txt kind="note" color={t.muted}>
                    {amount(item)}
                  </Txt>
                </Press>
                <IconButton
                  icon="close"
                  label={`Удалить: ${item.name}`}
                  color={t.muted}
                  onPress={() => shoppingStore.set((list) => list.filter((i) => i.id !== item.id))}
                />
              </View>
            ))}
          </Group>
        )}
      </ScrollView>
      {items.length > 0 && !keyboard && (
        <View style={[styles.actions, { paddingBottom: barSpace || 12 }]}>
          <Button
            grow
            icon="share-outline"
            title="Поделиться"
            disabled={remaining.length === 0}
            onPress={() =>
              void Share.share({
                message: [
                  'Купить:',
                  ...remaining.map((i) => `• ${[i.name, amount(i)].filter(Boolean).join(' — ')}`),
                ].join('\n'),
              }).catch(() => {})
            }
          />
          {items.some((i) => i.checked) ? (
            <Button grow kind="soft" title="Убрать купленное" onPress={removeBought} />
          ) : (
            <Button
              grow
              kind="soft"
              title="Очистить"
              onPress={() =>
                confirm('Очистить список?', 'Все продукты удалятся.', 'Очистить', () => shoppingStore.set([]))
              }
            />
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingLeft: 18,
    paddingRight: 4,
    borderRadius: 26,
  },
  input: { flex: 1, minWidth: 0, minHeight: 52, lineHeight: undefined },
  item: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, confirm, Empty, IconButton } from '@/components/ui';
import { addToShopping, shoppingStore } from '@/lib/kitchen';
import { useTheme } from '@/lib/theme';
import { formatAmount } from '@/lib/units';

export default function ShoppingScreen() {
  const t = useTheme();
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
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={100} style={{ flex: 1 }}>
      <View style={[styles.add, { backgroundColor: t.surface, borderColor: t.border }]}>
        <TextInput
          value={name}
          onChangeText={setName}
          onSubmitEditing={add}
          submitBehavior="submit"
          returnKeyType="done"
          placeholder="Добавить продукт"
          placeholderTextColor={t.muted}
          style={{ flex: 1, minWidth: 0, color: t.text, fontSize: 16, minHeight: 44 }}
        />
        <IconButton icon="add" label="Добавить" disabled={!name.trim()} onPress={add} />
      </View>
      <FlatList
        data={sorted}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
        ListEmptyComponent={
          <Empty icon="cart-outline" title="Список пуст" text="Добавьте продукт сами или попросите помощника составить список для блюда." />
        }
        renderItem={({ item }) => (
          <View style={[styles.item, { borderColor: t.border }]}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.checked }}
              style={styles.check}
              onPress={() =>
                shoppingStore.set((list) => list.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))
              }
            >
              <Ionicons
                name={item.checked ? 'checkmark-circle' : 'ellipse-outline'}
                size={26}
                color={item.checked ? t.primary : t.muted}
              />
              <Text
                style={[
                  styles.name,
                  { color: item.checked ? t.muted : t.text, textDecorationLine: item.checked ? 'line-through' : 'none' },
                ]}
              >
                {item.name}
              </Text>
              <Text style={{ color: t.muted, fontSize: 15 }}>{amount(item)}</Text>
            </Pressable>
            <IconButton
              icon="close"
              label={`Удалить: ${item.name}`}
              color={t.muted}
              onPress={() => shoppingStore.set((list) => list.filter((i) => i.id !== item.id))}
            />
          </View>
        )}
      />
      {items.length > 0 && (
        <View style={styles.actions}>
          <Button
            grow
            icon="share-outline"
            title="Поделиться"
            disabled={remaining.length === 0}
            onPress={() =>
              void Share.share({
                message: ['Купить:', ...remaining.map((i) => `• ${[i.name, amount(i)].filter(Boolean).join(' — ')}`)].join('\n'),
              }).catch(() => {})
            }
          />
          {items.some((i) => i.checked) ? (
            <Button grow kind="soft" title="Убрать купленное" onPress={() => shoppingStore.set((l) => l.filter((i) => !i.checked))} />
          ) : (
            <Button
              grow
              kind="soft"
              title="Очистить"
              onPress={() => confirm('Очистить список?', 'Все продукты удалятся.', 'Очистить', () => shoppingStore.set([]))}
            />
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  add: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginVertical: 8, paddingLeft: 14, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  item: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  name: { flex: 1, fontSize: 17 },
  actions: { flexDirection: 'row', gap: 8, padding: 16 },
});

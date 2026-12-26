import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Press } from '@/components/Press';
import { recipeMeta } from '@/components/RecipeView';
import { useBarSpace } from '@/components/TabBar';
import { Button, confirm, Empty, Group, IconButton, ScreenTitle, Segments, Stars, Txt } from '@/components/ui';
import { describeError } from '@/lib/ai';
import { cooksStore, rankRecipes, recipesStore, saveRecipe, SCORES } from '@/lib/kitchen';
import { loadRecipe, type RecipeOption, searchRecipes } from '@/lib/search';
import { useTheme } from '@/lib/theme';
import { plural } from '@/lib/units';

const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });
const day = (at: number) =>
  new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });

export default function RecipesScreen() {
  const [tab, setTab] = useState<'list' | 'rating'>('list');
  const barSpace = useBarSpace();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: barSpace + 16 }}>
      <ScreenTitle title="Рецепты" />
      <View style={{ paddingHorizontal: 16, gap: 14 }}>
        <Segments
          label="Раздел"
          value={tab}
          options={[
            { value: 'list', title: 'Поиск и рецепты' },
            { value: 'rating', title: 'Рейтинг' },
          ]}
          onChange={setTab}
        />
        {tab === 'list' ? <RecipeList /> : <Rating />}
      </View>
    </ScrollView>
  );
}

function RecipeList() {
  const t = useTheme();
  const recipes = recipesStore.use();
  const ranks = new Map(rankRecipes(cooksStore.use()).map((r) => [r.title, r.average]));
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<RecipeOption[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const words = query.trim().toLowerCase();
  const shown = recipes.filter(
    (r) =>
      !words ||
      r.title.toLowerCase().includes(words) ||
      r.ingredients.some((i) => i.name.toLowerCase().includes(words)),
  );

  /** Новый запрос отменяет прежний, чтобы запоздавший ответ не подменил результат. */
  async function run(label: string, work: (signal: AbortSignal) => Promise<void>) {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(label);
    setError(null);
    try {
      await work(current.signal);
    } catch (e) {
      if (!current.signal.aborted) setError(describeError(e));
    } finally {
      if (controller.current === current) setBusy(null);
    }
  }

  const search = () => {
    const text = query.trim();
    if (!text) return;
    setOptions([]);
    void run('Ищу рецепты…', async (signal) => {
      const found = await searchRecipes(text, signal);
      if (!signal.aborted) setOptions(found);
    });
  };
  const load = (option: RecipeOption) =>
    void run(`Загружаю: ${option.title}`, async (signal) => {
      const recipe = await loadRecipe(option, signal);
      if (!signal.aborted) openRecipe(saveRecipe(recipe).id);
    });
  const reset = () => {
    controller.current?.abort();
    controller.current = null;
    setBusy(null);
    setError(null);
    setOptions([]);
    setQuery('');
  };

  return (
    <>
      <View style={[styles.search, { backgroundColor: t.surface }]}>
        <Ionicons name="search" size={20} color={t.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={search}
          returnKeyType="search"
          placeholder="Блюдо или продукты"
          placeholderTextColor={t.muted}
          accessibilityLabel="Поиск рецепта"
          style={[t.font.body, styles.input, { color: t.text }]}
        />
        {(!!query || !!busy) && <IconButton icon="close" label="Очистить поиск" color={t.muted} onPress={reset} />}
      </View>
      {!!words && !busy && <Button icon="sparkles" title="Найти с нейросетью" onPress={search} />}
      {busy && (
        <View style={styles.busy}>
          <ActivityIndicator color={t.ink} />
          <Txt color={t.muted} style={{ flexShrink: 1 }}>
            {busy}
          </Txt>
        </View>
      )}
      {error && (
        <Txt accessibilityRole="alert" color={t.accent}>
          {error}
        </Txt>
      )}
      {options.length > 0 && (
        <>
          <Txt kind="label" color={t.muted} style={{ paddingHorizontal: 16 }}>
            Нашлось
          </Txt>
          <Group>
            {options.map((option, index) => (
              <Press
                key={index}
                accessibilityRole="button"
                accessibilityLabel={`Загрузить рецепт: ${option.title}`}
                disabled={!!busy}
                onPress={() => load(option)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.tint }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt kind="headline">{option.title}</Txt>
                  <Txt kind="note" color={t.muted}>
                    {Math.round(option.time_minutes)} мин · {option.description}
                  </Txt>
                </View>
                <Ionicons name="download-outline" size={22} color={t.ink} />
              </Press>
            ))}
          </Group>
        </>
      )}

      {shown.length > 0 ? (
        <>
          <Txt kind="label" color={t.muted} style={{ paddingHorizontal: 16 }}>
            Мои рецепты
          </Txt>
          <Group>
            {shown.map((item) => (
              <Press
                key={item.id}
                accessibilityRole="link"
                onPress={() => openRecipe(item.id)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.tint }]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Txt kind="headline">{item.title}</Txt>
                  <Txt kind="note" color={t.muted}>
                    {recipeMeta(item)}
                  </Txt>
                  {ranks.has(item.title) && <Stars value={ranks.get(item.title)!} size={15} />}
                </View>
                <Ionicons name="chevron-forward" size={18} color={t.muted} />
              </Press>
            ))}
          </Group>
        </>
      ) : (
        !words && (
          <Empty
            icon="book-outline"
            title="Здесь будут ваши рецепты"
            text="Напишите в поиске блюдо или продукты: нейросеть подберёт рецепты, а выбранный сохранится здесь."
          />
        )
      )}
    </>
  );
}

function Rating() {
  const t = useTheme();
  const cooks = cooksStore.use();
  const recipes = recipesStore.use();
  if (!cooks.length) {
    return (
      <Empty
        icon="star-outline"
        title="Оценок пока нет"
        text="Приготовьте блюдо по рецепту и в конце поставьте оценку: здесь появится рейтинг."
      />
    );
  }
  return (
    <>
      <Txt kind="label" color={t.muted} style={{ paddingHorizontal: 16 }}>
        Лучшие блюда
      </Txt>
      <Group>
        {rankRecipes(cooks).map((item, index) => {
          const recipe = recipes.find((r) => r.title === item.title);
          return (
            <Press
              key={item.title}
              accessibilityRole={recipe ? 'link' : undefined}
              disabled={!recipe}
              onPress={() => recipe && openRecipe(recipe.id)}
              style={styles.row}
            >
              <Txt kind="title" color={index === 0 ? t.accent : t.muted} style={{ minWidth: 26 }}>
                {index + 1}
              </Txt>
              <View style={{ flex: 1, gap: 3 }}>
                <Txt kind="headline">{item.title}</Txt>
                <Stars value={item.average} size={16} />
                <Txt kind="note" color={t.muted}>
                  {plural(item.count, 'готовка', 'готовки', 'готовок')}
                </Txt>
              </View>
              <Txt kind="title">{item.average.toFixed(1).replace('.', ',')}</Txt>
            </Press>
          );
        })}
      </Group>
      <Txt kind="label" color={t.muted} style={{ paddingHorizontal: 16 }}>
        Дневник готовки
      </Txt>
      <Group>
        {cooks.map((cook) => (
          <View key={cook.id} style={[styles.row, { paddingRight: 6 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt kind="headline">{cook.title}</Txt>
              <Txt kind="note" color={t.muted}>
                {day(cook.at)} · {SCORES[cook.score - 1]}
              </Txt>
              {!!cook.note && <Txt>{cook.note}</Txt>}
            </View>
            <Stars value={cook.score} size={14} />
            <IconButton
              icon="close"
              label={`Удалить оценку: ${cook.title}`}
              color={t.muted}
              onPress={() =>
                confirm('Удалить оценку?', `${cook.title}, ${day(cook.at)}`, 'Удалить', () =>
                  cooksStore.set((list) => list.filter((c) => c.id !== cook.id)),
                )
              }
            />
          </View>
        ))}
      </Group>
    </>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 18,
    paddingRight: 4,
    borderRadius: 26,
    minHeight: 52,
  },
  input: { flex: 1, minWidth: 0, minHeight: 52, lineHeight: undefined },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
});

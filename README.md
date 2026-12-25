# Cooking

Помощник для домашней готовки на Android и iOS (Expo, React Native).
На выбор пять нейросетей: Claude, ChatGPT, Gemini, DeepSeek, Алиса (Yandex AI Studio).

## Оформление

Три стиля, у каждого светлая и тёмная тема. Меняются в приложении: «Профиль» → «Оформление».

- **iOS** — системный шрифт, карточки-списки, парящие стеклянные панели. На iOS 26 и новее стекло системное (Liquid Glass).
- **Android** — в духе Android 17 (Material 3 Expressive): фон в тон палитры, крупные скруглённые плитки.
- **Nothing** — чёрно-белый, с красным акцентом и точечным шрифтом.

У iOS и Android семь цветовых палитр (`src/lib/palette.ts`), у Nothing своя.
Шрифты и цвета собраны в `src/lib/theme.ts`.

Картинка над рецептами выбирается в профиле: две гифки, котик в цвет палитры или своя картинка.
Своя копируется в папку приложения (`src/lib/scenes.ts`), в настройках хранится только имя файла.

Шрифты в `assets/fonts` распространяются по лицензии OFL;
`CookingDots` — изменённый Handjet.

## Запуск на телефоне

Нужны Node.js 22+ и бесплатный аккаунт expo.dev.

```bash
npm install
npx eas-cli@latest build --profile preview --platform android   # облачная сборка APK
```

Локально: `npx expo run:android` (Android Studio) или `npx expo run:ios` (Mac с Xcode).
Для сборки под iPhone через EAS нужен платный аккаунт Apple Developer.

При первом запуске: «Профиль» → выбрать нейросеть → «Получить ключ» → вставить ключ → «Сохранить».

## Сборка для iPhone

GitHub → Actions → «Сборка iOS» → Run workflow. Готовый `Cooking-unsigned.ipa` появится в Artifacts;
без подписи он ставится через Sideloadly или AltStore.

## Где что лежит

- `src/lib/prompt.ts` — инструкция помощнику
- `src/lib/providers/catalog.ts` — список нейросетей и моделей (новую модель добавлять сюда)
- `src/lib/providers/` — запросы к каждой нейросети
- `src/lib/ai.ts` — ход помощника и тексты ошибок
- `src/lib/tools.ts` — действия, доступные помощнику: рецепт, покупки, таймеры
- `src/lib/chat.ts` — переписка и фото
- `src/lib/kitchen.ts` — рецепты, покупки, таймеры, настройки
- `src/lib/secret.ts` — ключ в Keychain / Keystore
- `src/app/` — экраны

## Проверки

```bash
npm run typecheck
npm test
```

Ключ хранится на телефоне пользователя. Не вписывайте свой ключ в код:
из опубликованного приложения его можно извлечь и тратить ваш баланс.

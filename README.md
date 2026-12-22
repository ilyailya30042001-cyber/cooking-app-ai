# Cooking

Помощник для домашней готовки на Android и iOS (Expo, React Native).
На выбор четыре нейросети: Claude, ChatGPT, Gemini, DeepSeek.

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

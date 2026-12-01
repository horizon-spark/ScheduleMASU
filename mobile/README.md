# ScheduleMASU (мобильный клиент)

Мобильное приложение расписания Мурманского арктического университета. В коде и
интерфейсе местами сохраняется историческое имя MAUverse; MAUverse как будущий
личный кабинет студента — отдельный проект.

Сейчас в приложении: расписание групп, преподавателей и аудиторий, профиль и авторизация через LDAP. Развитие личного кабинета (главная, сервисы, успеваемость и другие разделы) вынесено в отдельный проект.

## Стек

- Expo SDK 58, React Native 0.88, React 19, TypeScript
- Expo Router (`src/app`)
- Axios + refresh-токены, SecureStore
- AsyncStorage для выбранного субъекта и кеша расписания
- API — прокси в папке [`api/`](../api) этого репозитория

## Запуск

```bash
npm install
cp .env.example .env
# укажите EXPO_PUBLIC_API_BASE_URL
npm start
```

Для локальной разработки допустим HTTP-адрес прокси. Production-сборка требует `https://` — это проверяется в `app.config.js` и `src/api/client.ts`.

## Фирменный стиль

Палитра, шрифты и логотип взяты из [фирменного стиля МАУ](https://mauniver.ru/info/design/):

- основной цвет — `#0064BE`, дополнительный — `#008CFA`;
- заголовки — Montserrat, основной текст — Open Sans;
- логотип: цветная версия на белом фоне, белая — на фирменном синем;
- исходники и производные ассеты — в `assets/images/brand/`.

Внешнее использование логотипа и графики согласуется с университетом
(`marketing@mauniver.ru`).

## Команды

```bash
npm start                 # Expo dev server
npm run android           # Android
npm run ios               # iOS (в релизе пока не используется)
npm run web               # web-сборка
npx tsc --noEmit          # typecheck
npm run lint              # eslint (expo lint)
npm test                  # unit-тесты (vitest)

# web-export — это production-бандл, поэтому нужен HTTPS-адрес API:
EXPO_PUBLIC_API_BASE_URL=https://example.com/api npx expo export --platform web
# Windows PowerShell:
# $env:EXPO_PUBLIC_API_BASE_URL='https://example.com/api'; npx expo export --platform web

npx expo-doctor           # диагностика зависимостей
```

## Структура

```
src/
  api/         клиент, авторизация, эндпоинты расписания
  app/         экраны Expo Router: (auth), (app)
  components/  schedule/*, profile/*
  constants/   календарь, тема
  context/     AuthContext
  hooks/       useSchedule, useProfileSelection
  types/       субъект расписания
  utils/       storage, cache, subjects, errors
```

## Релиз

Целевая площадка — RuStore (Android). Порядок сборки, HTTPS-требования, подпись, замена старого Mauverse и чек-лист публикации: [RELEASE.md](./RELEASE.md).

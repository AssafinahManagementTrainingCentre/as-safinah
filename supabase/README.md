# Приём заявок на обучение

`submit-application` принимает публичную заявку без аккаунта. Она проверяет поля, программу и токен Cloudflare Turnstile, затем сохраняет запись через закрытую функцию Postgres. Повтор токена отклоняется. Лимит — три записи на один email за час. Сотрудники с доступом к редактору базы центра могут проверять заявки там.

Планируемый клиент отправляет JSON с полями `fullName`, `email`, `programmeId`, `message`, `consent` и `turnstileToken`. Раздел оплаты: `funding` (`organisation` — счёт организации, `exempt` — освобождение, `other` — самостоятельно или иначе). Для `organisation` обязательны `organisationName`, `billingContact`, `billingEmail` (необязателен `billingReference`); для `exempt` — `exemptionReason` (`scholarship`, `staff`, `partner`, `hardship`, `other`); для `other` — `paymentMethod` (`bank-transfer`, `cash`, `card-at-centre`, `other`). Поле `paymentNote` необязательно. Данные карт и счетов не принимаются. Сейчас приём открыт только для программы `management`. На успех функция возвращает HTTP 201 и `id`. Код `submission_limited` означает, что исчерпан лимит или токен уже использован. Интерфейс подтверждает приём только после ответа 201.

Для подключения нужны:

- `APPLICATION_SITE_ORIGIN` — точный origin сайта без пути и завершающего слеша.
- `APPLICATION_TURNSTILE_SECRET` — секрет виджета в Supabase Edge Function Secrets. Публичный ключ виджета понадобится клиенту. Действие виджета — `student-application`.
- `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` — переменные окружения Edge Function, предоставляемые Supabase. За пределы серверной среды ключ не передаётся.

Проверка обработчика из корня проекта: `node --test supabase/tests/submit-application.test.js`. SQL-файл `supabase/checks/applications.sql` проверяет установленную миграцию в тестовой базе и отменяет свои записи через `rollback`. Рабочий сайт подключается после проверки миграции и функции на тестовом окружении.

# Google Таблица и Telegram для заявок

## Письмо о бронировании однодневного занятия

Для нового бронирования `management-intro-am` или `management-intro-pm` Apps Script отправляет письмо со всеми полями формы. Получателя задаёт свойство скрипта `APPLICATIONS_NOTIFICATION_EMAIL` (например, тестовый адрес в Development). В Production укажите принадлежащий центру адрес. Это свойство хранится в Apps Script, а не в клиентском JavaScript. Запустите `setupApplicationsSheet` после обновления кода: он добавит недостающие столбцы и сохранит существующие данные и фильтры. Затем обновите развёртывание Web app с прежним URL и разрешите отправку почты от владельца скрипта. Столбец **Booking email** помечается **Sent** после отправки; при сбое доставка повторяется. Письмо сообщает, что сотрудник ещё должен подтвердить место и только после этого начинаются 72 часа на оплату. Проверьте пробную заявку и письмо в Development до выпуска.

Запись заявки и создание двух заданий доставки происходят в одной транзакции. Функция `deliver-applications` забирает задания по расписанию. Каждый канал имеет собственный статус доставки и повторяется при сбое. В Google Таблице повтор проверяется по номеру заявки. При неопределённом сетевом результате Telegram может прислать повторное сообщение с тем же номером.

В листе **Applications** 19 столбцов: внутренний UUID, дата, имя, email, курс, ответственный, статус, **Reference** (публичный номер, например `AS-0001`), **Payment status**, **WhatsApp**, **Telegram**, **Message**, **Booking email**, **Session date**, **City and country**, **Payment method**, **Language**, **Consent at**, **Initial booking state** (состояние только на момент отправки). Фильтр доступен в заголовках, включая **Course**. Сотрудники редактируют **Assignee** и **Status**. Эти рабочие поля остаются в таблице. Повтор доставки сохраняет их значения. Список статусов: **New**, **In progress**, **Contacted**, **Closed**.

Для обновления существующей таблицы сохраните новый `Code.gs`, ещё раз запустите `setupApplicationsSheet`, проверьте добавление столбцов справа от **Payment status** и обновите версию существующего развёртывания Apps Script, сохранив его URL. Затем разверните обновлённые серверные функции. Настройка не заменяет существующие строки, ответственных и статусы. Старые сообщения Telegram остаются в истории; у ранее поданных заявок новые контактные столбцы могут быть пустыми.

Форма билета на `#/apply/management-intro` отправляет заявку через `submit-verified-application` в Supabase. `deliver-applications` передаёт её в бот и Apps Script, который записывает строку и посылает письмо. Секрет Apps Script и токен Telegram не попадают в браузер. Для даты 23 января 2027 года примените миграцию `20261226000100_intro_ticket_release.sql` **только в Development**, затем разверните обновлённую `deliver-applications`. Обновите тестовый Apps Script и его Web app. Для переноса в Production повторите процесс с отдельными ботом, таблицей и секретами после отдельного разрешения на выпуск.

## Настройка после проверки

1. Создайте закрытую Google Таблицу центра и предоставьте доступ сотрудникам, которые работают с заявками. В **Extensions → Apps Script** добавьте `Code.gs`. В **Script properties** укажите `APPLICATIONS_SPREADSHEET_ID`, сгенерированный секрет `APPLICATIONS_SHEETS_SECRET` (не менее 32 символов) и список ответственных `APPLICATIONS_ASSIGNEES` через `|`, например `Coordinator|Admissions`. Без списка **Assignee** заполняется вручную. Запустите `setupApplicationsSheet` от владельца, чтобы настроить заголовки, фильтр и выпадающие списки. При обновлении списка ответственных запустите настройку повторно.
2. Разверните Apps Script как Web app с исполнением от владельца и доступом для внешнего вызова сервера. Доступ к самой таблице остаётся закрытым. Веб-приложение проверяет отдельный общий секрет перед записью. Его URL должен оканчиваться на `/exec`.
3. Создайте бота центра через BotFather, нажмите **Start** в личном чате и определите ID чата через Bot API с приложением под вашим контролем. Укажите `APPLICATION_TELEGRAM_BOT_TOKEN` и `APPLICATION_TELEGRAM_CHAT_ID` в Edge Function Secrets.
4. Укажите `APPLICATION_SHEETS_URL`, `APPLICATION_SHEETS_SECRET` (тот же секрет, что в Apps Script) и отдельный `APPLICATION_DELIVERY_SECRET` (не менее 32 символов) в Edge Function Secrets. Системные `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` предоставляются Supabase.
5. Примените миграции и разверните `deliver-applications` в тестовом окружении. Настройте Supabase Cron на вызов функции раз в минуту. Храните URL проекта и `APPLICATION_DELIVERY_SECRET` в Vault под именами `application_project_url` и `application_delivery_secret`. Используйте [планирование Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions) и заголовок `x-delivery-secret`. Пример задачи приведён ниже.
6. Отправьте пробную заявку и проверьте запись в Supabase, сообщение в Telegram и строку в таблице. Назначьте ответственного, смените статус и убедитесь, что эти значения сохранены при повторной доставке.

```sql
select cron.schedule('deliver-applications', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'application_project_url')
      || '/functions/v1/deliver-applications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-delivery-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'application_delivery_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$job$);
```

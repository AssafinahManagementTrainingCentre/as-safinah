# Google Таблица и Telegram для заявок

Запись заявки и создание двух заданий доставки происходят в одной транзакции. Функция `deliver-applications` забирает задания по расписанию. Каждый канал имеет собственный статус доставки и повторяется при сбое. В Google Таблице повтор проверяется по номеру заявки. При неопределённом сетевом результате Telegram может прислать повторное сообщение с тем же номером.

В листе **Applications** девять столбцов: внутренний UUID, дата, имя, email, курс, ответственный, статус, **Reference** (публичный номер, например `AS-0001`) и **Payment status**. Фильтр доступен в заголовках, включая **Course**. Сотрудники редактируют **Assignee** и **Status**. Эти рабочие поля остаются в таблице. Повтор доставки сохраняет их значения. Список статусов: **New**, **In progress**, **Contacted**, **Closed**.

Для обновления существующей тестовой интеграции сначала примените миграцию номеров. Затем сохраните новый `Code.gs`, ещё раз запустите `setupApplicationsSheet` для добавления **Reference** и обновите версию существующего развёртывания Apps Script, сохранив его URL. После этого обновите функции `submit-application` и `deliver-applications`. Старые сообщения Telegram остаются в истории. Для уже доставленной строки **Reference** заполнится, если она повторно поступит в Google Таблицу. Миграция самостоятельно не отправляет старые заявки повторно.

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

# הקמת דשבורד הניהול (/admin)

הדשבורד נמצא בכתובת `https://www.lamma-cafe.co.il/admin`.
הוא צריך מסד נתונים משלו (Firebase, חינמי) ו־6 משתנים ב־Vercel. ההקמה חד־פעמית ולוקחת כ־15 דקות.

## 1. יצירת פרויקט Firebase

1. נכנסים ל־<https://console.firebase.google.com> ← **Add project** (יצירת פרויקט).
2. שם: `lamma-cafe`. את Google Analytics אפשר לכבות.
3. **Build ← Authentication ← Get started ← Sign-in method ← Email/Password ← Enable ← Save.**
4. **Build ← Firestore Database ← Create database**
   - Location: `me-west1 (Tel Aviv)` (או `eur3`).
   - Start in **production mode**.
5. בלשונית **Rules** של Firestore מדביקים את התוכן של `firebase/firestore.rules` מהריפו ← **Publish**.
   (הכלל חוסם כל גישה ישירה מהדפדפן. רק השרת של האתר ניגש לנתונים.)

## 2. איסוף הערכים

| משתנה | מאיפה לוקחים |
|---|---|
| `FIREBASE_PROJECT_ID` | ⚙️ Project settings ← General ← **Project ID** |
| `FIREBASE_API_KEY` | ⚙️ Project settings ← General ← **Web API Key** |
| `FIREBASE_SERVICE_ACCOUNT` | ⚙️ Project settings ← **Service accounts ← Generate new private key**. יורד קובץ JSON: פותחים אותו ומדביקים את **כל התוכן** כמו שהוא. |
| `ADMIN_SESSION_SECRET` | מחרוזת אקראית (ראו למטה) |
| `ADMIN_TOTP_KEY` | מחרוזת אקראית (ראו למטה) |
| `ADMIN_EMAILS` | האימייל של המנהל הראשי. מי שנרשם עם האימייל הזה מקבל הרשאת מנהל אוטומטית. אפשר כמה, מופרדים בפסיק. |

**יצירת שתי המחרוזות האקראיות:** פותחים כל דפדפן, לוחצים F12 ← Console, מדביקים ומקישים Enter:

```js
[...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join("")
```

מריצים פעמיים: תוצאה אחת ל־`ADMIN_SESSION_SECRET`, השנייה ל־`ADMIN_TOTP_KEY`.

> ⚠️ קובץ ה־JSON והמחרוזות הם מפתחות סודיים. לא שולחים אותם בצ׳אט או במייל, ואחרי ההדבקה ב־Vercel מוחקים את קובץ ה־JSON מהמחשב.
> אם `ADMIN_TOTP_KEY` משתנה בעתיד, כל המשתמשים יצטרכו להגדיר מחדש את ה־Authenticator.

## 3. הגדרה ב־Vercel

פרויקט **lamma-cafe** ← **Settings ← Environment Variables** ← מוסיפים את 6 המשתנים (סביבת Production, ואם רוצים גם Preview) ← **Save**.
אחר כך: **Deployments** ← על הפריסה האחרונה ⋯ ← **Redeploy**.

## 4. כניסה ראשונה

1. נכנסים ל־`/admin/register` ונרשמים עם האימייל שהוגדר ב־`ADMIN_EMAILS`.
2. סורקים את קוד ה־QR עם Google Authenticator (או Microsoft Authenticator) ומקלידים את הקוד.
3. מגיעים לדשבורד.

## איך זה עובד

- **כניסה בשני שלבים:** סיסמה ואז קוד בן 6 ספרות מהאפליקציה. בלי הקוד אין גישה לשום נתון.
- **הרשמה של משתמשים נוספים:** כל אחד יכול להירשם ב־`/admin/register`, אבל לא רואה כלום עד שמנהל מאשר אותו במסך **משתמשים**.
- **הגנות:** נעילה ל־15 דקות אחרי 5 קודים שגויים, הגבלת ניסיונות התחברות, קוד לא תקף לשימוש חוזר, סשן של 12 שעות. הסרת הרשאה או חסימה מנתקות את המשתמש מיד.
- **טלפון שאבד:** מנהל אחר לוחץ **איפוס אימות** ליד המשתמש, ובכניסה הבאה הוא סורק QR חדש. אם יש רק מנהל אחד, שמרו את מפתח ההזנה הידנית מהגדרת ה־Authenticator במקום בטוח.

### החישובים

- **הכנסות:** סגירת יום לפי אמצעי תשלום, כולל מע״מ (כמו דוח Z).
- **עלות מכר:** חומרי גלם ומזון, משקאות ומוצרים למכירה, אריזות.
- **רווח גולמי** = הכנסות − עלות מכר.
- **רווח תפעולי** = רווח גולמי − כל שאר ההוצאות (שכר, שכירות, חשבונות, עמלות ועוד).
- ברירת המחדל מציגה סכומים **לפני מע״מ**, לפי שיעור המע״מ שבהגדרות (18%). הוצאה שסומנה "ללא מע״מ" (למשל משכורות) לא מנוכה.
- יש השוואה לתקופה הקודמת וייצוא CSV לאקסל או לרואה החשבון.

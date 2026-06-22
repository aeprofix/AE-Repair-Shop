AE PRO FIX REPAIR OS ONLINE v1

This is the full online version of AE PRO FIX repair shop management system.
It keeps the previous functional modules but changes the data engine to cloud database.

DEFAULT LOGIN
Username: admin
Password: 1234

IMPORTANT
- If firebase-config.js is not filled, the app runs in local preview mode only.
- To open anywhere and see the same data, you must connect Firebase Firestore and deploy the web app.
- After online setup, every PC/phone/tablet opens the same link and reads the same data.

MAIN FILES
index.html                 Main app
styles.css                 Premium UI design
app.js                     Full system logic
firebase-config.js         Firebase config
firestore.rules            Firestore security rules
firebase.json              Firebase hosting config
assets/ae_pro_fix_logo.svg Default logo
assets/payment_qr.svg      Default QR placeholder

MODULES INCLUDED
- Login username/password
- Dashboard premium KPI
- Dark mode switch
- Global search
- Repair Jobs
- Manual Item and Description
- Customers
- Inventory
- PriceBook reference only
- Part Usage + stock deduct
- Payments + balance update
- Warranty
- Expenses
- Suppliers
- Premium invoice with logo + QR
- Invoice print
- Invoice PDF export
- WhatsApp customer update
- Delete/Edit/Add record
- Reports
- Settings
- Export Excel multi-sheet workbook
- Import Excel / JSON backup
- Online Firebase cloud sync
- PWA install support

BASIC FLOW
1. Setup Firebase.
2. Fill firebase-config.js.
3. Deploy to Firebase Hosting or Cloudflare Pages.
4. Open system link anywhere.
5. Login and use system.

Do not use Excel as the main database for online use. Excel is now used for export, report, and backup.

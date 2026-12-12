// Arabic is what the code writes. For English, what appears on screen is translated as it appears.
// The choice is per device.
export const lang = localStorage.getItem('bitna_lang') === 'en' ? 'en' : 'ar';
export const locale = lang === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn';
export function setLang(l) {
  localStorage.setItem('bitna_lang', l);
  location.reload();
}

// "§" stands for any text; it is put back in the same order (or "§2" first, "§1" second).
const T = `
الشكل|Appearance
الأصلي|Original
دواير|Circles
مكعبات|Blocks
دفتر|Notebook
تغيير الشكل بيتحفظ على الموبايل ده بس.|The look is saved on this phone only.
سجّل بدوسة|Tap to add
صرف الفترة|Spent in this period
الإضاءة|Brightness
فاتح|Light
غامق|Dark
زي التليفون|Same as phone
المزامنة: §|Sync: §
مهامكم ومشاويركم وفلوسكم في مكان واحد، بينكم انتم الاتنين.|Your tasks, errands and money in one place, just the two of you.
مفتاح GitHub (Token)|GitHub token
ريبو البيانات (Private)|Data repository (private)
اتصل|Connect
المفتاح بيتحفظ على الجهاز ده بس. بياناتكم بتتشفّر قبل ما تتحفظ على GitHub.|The token stays on this device only. Your data is encrypted before it is saved to GitHub.
جرّب من غير اتصال|Try without connecting
بيتصل...|Connecting...
مفيش اتصال بالنت|No internet connection
المفتاح مش صالح أو انتهت مدته|The token is invalid or expired
المفتاح مالوش صلاحية على الريبو|The token has no access to the repository
المفتاح مش صالح|The token is invalid
مش لاقي الريبو. اتأكد من اسمه، وإن المفتاح ليه صلاحية عليه|Repository not found. Check its name and that the token can access it
الريبو ده Public. لازم يبقى Private|This repository is public. It must be private
المفتاح محتاج صلاحية كتابة (Contents: Read and write)|The token needs write access (Contents: Read and write)
بيحمّل...|Loading...
مش قادر أقرا البيانات: §|Could not read the data: §
جرّب تاني|Try again
خروج|Sign out
نجهّز بيتكم|Set up your home
اسمك|Your name
اسم شريكك|Partner's name
مثلاً: سارة|e.g. Sara
يوم القبض في الشهر|Payday (day of month)
كلمة سر التشفير|Encryption passphrase
نسخ|Copy
دي اللي بتقفل بياناتكم.|This locks your data.
اكتبوها في مكان آمن|Write it down somewhere safe
. شريكك هيحتاجها أول مرة يدخل. لو اتنست، البيانات مش هترجع.|. Your partner needs it the first time. If it is lost, the data cannot be recovered.
كتبت كلمة السر في مكان آمن|I wrote the passphrase down
يلا نبدأ|Let's start
اتنسخت|Copied
انسخها يدوي|Copy it by hand
كلمة السر لازم تبقى 10 حروف على الأقل|The passphrase needs at least 10 characters
حصلت مشكلة: §|Something went wrong: §
اكتب كلمة سر التشفير|Enter your passphrase
نفس الكلمة اللي اتعملت أول مرة. هنفتكرها على الجهاز ده.|The one created the first time. This device will remember it.
افتح|Open
بيفتح...|Opening...
كلمة السر غلط|Wrong passphrase
الموبايل ده بتاع مين؟|Whose phone is this?
متابعة|Continue
بيحفظ البيانات أول مرة... ممكن ياخد دقيقة، ماتقفلش الصفحة|Saving for the first time... it may take a minute, keep the page open
بيفتح|Opening
لسه ماتزامنش|Not synced yet
الرئيسية|Home
فلوسنا|Money
الحركات|Records
المهام|Tasks
إضافة|Add
رجوع|Back
المزيد|More
📦 من غير تصنيف|📦 No category
من غير تصنيف|No category
تحويل: § ← §|Transfer: §2 ← §1
دخل|Income
مصروف|Expense
مفيش مصاريف في الفترة دي|No expenses in this period
ميزانية الشهر|Monthly budget
باقي § ج.م|§ EGP left
عدّيتوها بـ § ج.م|Over by § EGP
صباح الخير يا §|Good morning, §
مساء الخير يا §|Good evening, §
عدّيتوا ميزانية الشهر بـ § ج.م|You are § EGP over the monthly budget
قربتوا من ميزانية الشهر: باقي § ج.م|Close to the monthly budget: § EGP left
تقدروا تصرفوا النهارده|You can both spend today
من الفلوس المشتركة تقدروا تصرفوا|From shared money you can spend
تقدر تصرف النهارده|You can spend today
§ تقدر تصرف النهارده|§ can spend today
اتصرف § من § النهارده|Spent § of § today
باقي|There are
يوم على القبض (§)|days to payday (§)
فلوس متاحة|Available money
التزامات لسه|Bills still due
ابدأ بإضافة حساباتكم|Start by adding your accounts
مفيش حسابات صرف هنا|No spending accounts here
ضيف الكاش اللي معاك ومعاها والبنوك والكريدت، وهنحسبلكم تقدروا تصرفوا كام كل يوم.|Add your cash, banks and credit cards, and we will work out what you can spend each day.
ضيف حساب (كاش أو بنك أو محفظة) ليه صاحب، أو اختار "الاتنين".|Add an account (cash, bank or wallet) with an owner, or choose "Both".
ضيف حساب|Add account
مشترك|Shared
مع §|With §
كريدت مستحق|Credit due
التزامات الدورة دي|Bills this cycle
الكل|All
ادفع|Pay
ادفع §|Pay §
متأخر|Late
المهام الجاية|Upcoming tasks
مفيش مهام مفتوحة 🎉|No open tasks 🎉
+ مهمة|+ Task
تم|Done
الفلوس راحت فين|Where the money went
إجمالي المصاريف|Total expenses
التقرير الكامل|Full report
آخر الحركات|Latest records
لسه مفيش حركات|No records yet
المشترك|Shared
الاتنين|Both
متاح §|§ available
السداد يوم §|Due on day §
مقفول|Closed
تحويل|Transfer
إجمالي الفلوس|Total assets
إجمالي اللي علينا|Total liabilities
الرصيد|Balance
حسابات مشتركة|Shared accounts
§ (مش داخلة في الإجمالي فوق)|§ (not in the total above)
خارج الإجمالي|Not in totals
لسه مفيش حسابات. ابدأ بالكاش اللي معاك ومعاها، وبعدين البنوك والكريدت.|No accounts yet. Start with your cash, then banks and credit cards.
خبّي الحسابات المقفولة|Hide closed accounts
اعرض الحسابات المقفولة|Show closed accounts
تعديل|Edit
المستحق|Amount due
المستحق §|§ due
− مصروف|− Expense
+ دخل|+ Income
🔁 تحويل|🔁 Transfer
مفيش حركات|No records
الدورة دي (من القبض للقبض)|This cycle (payday to payday)
الدورة اللي فاتت|Last cycle
الشهر ده|This month
الشهر اللي فات|Last month
آخر 3 شهور|Last 3 months
السنة دي|This year
كل الوقت|All time
فترة مخصصة|Custom period
ابحث بكلمة أو مبلغ أو مكان...|Search a word, amount or place...
فلاتر أكتر|More filters
فلاتر أكتر (§)|More filters (§)
كل الأنواع|All types
مصاريف|Expenses
تحويلات|Transfers
الكل (مين)|Anyone
كل الحسابات|All accounts
كل البنود|All categories
كل الأماكن|All places
كل المشاريع|All projects
البحث في كل الوقت|Searching all time
§ نتيجة|§ results
الفرق|Net
مفيش حركات بالفلاتر دي|Nothing matches these filters
بيظهر أول § من §. ضيّق الفلاتر أو نزّل Excel.|Showing the first § of §. Narrow the filters or download Excel.
النتيجة الشهرية|Calendar
الشهر اللي قبله|Previous month
الشهر اللي بعده|Next month
سبت|Sat
حد|Sun
اتنين|Mon
تلات|Tue
أربع|Wed
خميس|Thu
جمعة|Fri
مفيش حركات في اليوم ده|Nothing on this day
المهام والمشاوير|Tasks and errands
مهمة جديدة|New task
كل القوايم|All lists
من غير قايمة|No list
لسه|To do
خلصت|Done
التكلفة المتوقعة لـ §|Expected cost of §
مفيش مهام خلصت لسه|No finished tasks yet
مفيش مهام هنا|No tasks here
مصروف كل يوم على التقويم|Each day's spending
التقارير|Reports
صرفتوا إيه وفين في أي فترة|What you spent, for any period
الالتزامات|Bills
إيجار، أقساط، جمعيات|Rent and instalments
البنود والميزانيات|Categories and budgets
حد لكل بند في الشهر|A monthly limit per category
عايز أشتري|I want to buy
تساوي كام يوم من مصروفكم؟|How many days of spending is it?
تصدير واستيراد CSV|Export and import CSV
ملف Excel، أو هات بياناتك من AndroMoney|Excel file, or bring your AndroMoney data
نسخة احتياطية|Backup
نزّل أو رجّع كل البيانات|Download or restore everything
الإعدادات|Settings
الأسماء، يوم القبض، الأمان|Names, payday, security
متوسط اليوم §|§ a day
صرفتوا §% أكتر من الفترة اللي قبلها (§)|§% more than the period before (§)
صرفتوا §% أقل من الفترة اللي قبلها 👏 (§)|§% less than the period before 👏 (§)
نفس الفترة اللي قبلها (§)|Same as the period before (§)
حسب البند|By category
حسب المكان|By place
من غير مكان|No place
حسب مين|By person
حسب الحساب|By account
أكبر 10 مصاريف|Top 10 expenses
الأحد|Sunday
الإتنين|Monday
الحد|Limit
التلات|Tuesday
الأربع|Wednesday
الخميس|Thursday
الجمعة|Friday
السبت|Saturday
في الشهر تقريباً|Per month, about
لسه في الدورة دي|Still due this cycle
كل §|Every §
يوم § في الشهر|Day § of the month
يوم § في الشهر · §|Day § of the month · §
متوقف|Paused
ضيف الحاجات اللي بتدفعوها كل شهر أو كل أسبوع، وهتتخصم من المصروف اليومي لحد ما تدفعوها.|Add what you pay every month or week; it is held back from daily spending until paid.
اتلغى الدفع|Payment undone
اضغط على أي بند عشان تعدّله|Tap a category to edit it
الإجمالي|Total
اتدفع|Paid
الباقي|Left
الدورة دي: § – §|This cycle: § – §
اتدفع § · باقي §|Paid § · § left
كمّل الدفع §|Pay rest §
ده جزء بس، والباقي لسه عليّا|Partial payment, the rest is still due
دفعت قبل كده § من §|Already paid § of §
تلغي كل الدفعات بتاعة التاريخ ده؟|Undo all payments for this date?
الغي الدفعات|Undo payments
زيادة §|Over by §
باقي §|§ left
الدورة: § – §|Cycle: § – §
اضغط على أي بند عشان تحطله ميزانية|Tap a category to set its budget
ميزانية الشهر كله|Budget for the whole month
اكتب الحد (سيبه فاضي عشان تلغيه)|Enter the limit (leave empty to remove)
حفظ|Save
الميزانية|Budget
اتصرف|Spent
اتحفظت الميزانية ✓|Budget saved ✓
اتلغت الميزانية|Budget removed
اكتب سعر الحاجة وهنقولك تساوي كام يوم من المصروف اليومي (§). تقدر تغيّر الشخص من الرئيسية.|Enter a price to see how many days of spending it equals (§). Change the person on the home page.
السعر|Price
مصروفكم اليومي دلوقتي:|Your daily amount now:
أقل من يوم|Less than a day
§ يوم|§ days
يوم|days
من مصروفكم اليومي (§ ج.م)|of your daily amount (§ EGP)
من الفلوس المتاحة|Of available money
المصروف اليومي بعدها|Daily amount after
الفلوس مش هتكفي لحد القبض لو اشتريتها دلوقتي|The money will not last to payday if you buy it now
هتقلل مصروفكم اليومي للنص تقريباً، فكّر تأجلها لبعد القبض|It would halve your daily amount; consider waiting until payday
تمام، مش هتأثر كتير|Fine, it will not change much
الأكتر استخداماً|Most used
عام|General
ضيف حساب الأول (كاش أو بنك)|Add an account first (cash or bank)
اختار|Choose
+ تصنيف جديد|+ New category
الرئيسي (مثلاً: شخصي)|Main (e.g. Personal)
الفرعي (اختياري)|Sub (optional)
ضيف|Add
في حساب|Into account
من حساب|From account
لحساب|To account
مين|Who
المشروع|Project
المكان|Place
التكرار|Repeat
مرة واحدة|Once
كل أسبوع|Every week
كل شهر|Every month
ملاحظة|Note
التصنيف|Category
اليوم اللي قبله|Previous day
اليوم اللي بعده|Next day
يتحسب في رصيد الحساب|Count in the account balance
يتحسب في الميزانية|Count in the budget
مسح|Delete
حفظ وإضافة كمان|Save and add next
حفظ التعديل|Save changes
اكتب اسم التصنيف|Enter the category name
اكتب المبلغ|Enter the amount
اختار حسابين مختلفين|Choose two different accounts
مصروف متكرر|Repeating expense
اتسجل، وعدّيتوا ميزانية الشهر ⚠️|Saved. You are over the monthly budget ⚠️
اتسجل، وقربتوا من ميزانية الشهر ⚠️|Saved. You are close to the monthly budget ⚠️
اتعدّل ✓|Updated ✓
اتسجل ✓|Saved ✓
تمسح الحركة دي؟|Delete this record?
امسح|Delete
اتمسحت|Deleted
المستحق (المبلغ الافتتاحي)|Amount due (opening)
المستحق عليك دلوقتي|Amount due now
المبلغ الافتتاحي|Initial amount
الرصيد دلوقتي|Current balance
حساب جديد|New account
تعديل الحساب|Edit account
النوع|Type
الاسم|Name
الرصيد بالسالب (فلوس علينا)|Negative balance (money we owe)
يوم الفاتورة|Billing day
يوم السداد|Payment day
الحد الائتماني|Credit limit
ملاحظات|Notes
بتاع مين|Owner
يتحسب في الإجمالي|Included in totals
يتحسب في "تقدروا تصرفوا كام النهارده"|Count in "what you can spend today"
مقفول (يستخبى من القوايم)|Closed (hidden from lists)
إلغاء|Cancel
اكتب اسم الحساب|Enter the account name
اتحفظ ✓|Saved ✓
تمسح حساب "§"؟|Delete account "§"?
عليه § حركة.|It has § records.
مفيش عليه حركات.|It has no records.
امسح الحساب وسيب حركاته في السجل|Delete the account, keep its records
امسح الحساب ومعاه كل حركاته|Delete the account and all its records
فيه تحويلات على الحساب ده. مسحها هيغيّر أرصدة الحسابات التانية. متأكد؟|This account has transfers. Deleting them changes other balances. Are you sure?
امسح الكل|Delete all
اتمسح|Deleted
تعديل المهمة|Edit task
مهمة / مشوار جديد|New task or errand
المهمة|Task
على مين|Who does it
فين|Where
تبع إيه|List
إمتى|When
التكلفة المتوقعة|Expected cost
تفاصيل|Details
اكتب المهمة|Enter the task
اتحفظت ✓|Saved ✓
تمسح المهمة دي؟|Delete this task?
تعديل الالتزام|Edit bill
التزام جديد|New bill
كل قد إيه|How often
شهري|Monthly
أسبوعي|Weekly
يوم كام في الشهر|Day of month
أنهي يوم|Which day
بيتدفع من|Paid from
المبلغ|Amount
متوقف مؤقتاً|Paused for now
اكتب الاسم والمبلغ|Enter a name and an amount
تمسح الالتزام ده؟ (المدفوعات القديمة هتفضل في الحركات)|Delete this bill? (past payments stay in records)
ضيف حساب الأول|Add an account first
دفع §|Pay §
المستحق يوم §|Due §
هتدفع من أنهي حساب؟|Which account do you pay from?
مستحق §|§ due
تاريخ الدفع|Payment date
افتكر الحساب ده للمرة الجاية|Remember this account next time
اختار الحساب|Choose the account
اتدفع § من §|Paid § from §
تعديل البند|Edit category
بند جديد|New category
رمز|Icon
التصنيف الرئيسي|Main category
الفرعي (سيبه فاضي لو ده رئيسي)|Sub-category (empty for a main one)
الاسم بالعربي (اختياري)|Arabic name (optional)
الميزانية في الشهر (اختياري)|Monthly budget (optional)
اكتب التصنيف الرئيسي|Enter the main category
تمسح بند "§"؟|Delete category "§"?
امسح البند وسيب حركاته زي ما هي|Delete the category, keep its records
امسح البند ومعاه حركاته (الفلوس هترجع للحسابات)|Delete the category and its records (money returns to the accounts)
مش لاقي عمود Amount في الملف. اتأكد إنه ملف CSV متصدّر من AndroMoney.|No Amount column in the file. Make sure it is a CSV exported from AndroMoney.
شكل الملف مختلف عن المتوقع. ابعت الملف لـ Claude يظبط الاستيراد عليه.|The file looks different from expected. Send it to Claude to adjust the import.
تصدير|Export
ملف فيه كل الحسابات والحركات بنفس أعمدة AndroMoney، ويتفتح على Excel.|All accounts and records in AndroMoney's columns; opens in Excel.
الملف مش متشفّر|The file is not encrypted
⬇︎ صدّر CSV|⬇︎ Export CSV
إزاي تطلّع الملف من AndroMoney|How to export from AndroMoney
افتح AndroMoney ←|Open AndroMoney →
(أو More)|(or More)
اختار|Choose
أو|or
وابعت الملف لنفسك (إيميل أو درايف)|and send the file to yourself (email or Drive)
اختاره من هنا ⬇︎|Pick it here ⬇︎
اختار ملف CSV|Choose a CSV file
امسح المستورد|Delete imported data
هيمسح اللي دخل من ملفات CSV بس:|Deletes only what came from CSV files:
حركة، و|records,
حساب، و|accounts, and
تصنيف اتعملوا مع الاستيراد. اللي سجلته بإيدك مش هيتمسح.|categories created by the import. What you entered yourself stays.
الحسابات:|Accounts:
الحسابات|Accounts
نزّل نسخة احتياطية الأول|Download a backup first
تمسح § حركة مستوردة من الموبايلين؟ مفيش رجوع غير من نسخة احتياطية.|Delete § imported records from both phones? Only a backup can bring them back.
اتمسح المستورد ✓|Imported data deleted ✓
لقيت في الملف|Found in the file
حركة من § § لـ § §|records from § § to § §
حركة|records
حساب ·|accounts ·
تصنيف|categories
· § سطر مش مفهوم هيتساب|· § unreadable lines will be skipped
§ حركة متستوردة قبل كده ومش هتتكرر.|§ records were imported before and will not repeat.
حدد كل حساب بتاع مين، ونوعه إيه.|Set each account's owner and type.
كل الحسابات بتاعة|All accounts belong to
كل حساب لوحده|Each on its own
(رصيد بداية §)|(opening balance §)
نوعه|Type
يتحط فين|Goes into
استورد § حركة|Import § records
بيتشفّر ويترفع...|Encrypting and uploading...
اتجهز § من §...|Prepared § of §...
اتستورد § حركة ✓|Imported § records ✓
حصلت مشكلة في الرفع: §|Upload failed: §
نزّل نسخة|Download a copy
ملف فيه كل بياناتكم.|A file with all your data.
الملف ده مش متشفّر|This file is not encrypted
، فخلّيه في مكان آمن ومتبعتوش لحد.|, so keep it safe and do not share it.
نزّل النسخة|Download backup
رجّع من نسخة|Restore from a copy
بيضيف اللي في الملف على البيانات الحالية (اللي ليه نفس الرقم بيتحدّث).|Adds the file to the current data (matching items are updated).
اختار ملف النسخة|Choose the backup file
ترجّع § عنصر من النسخة؟|Restore § items from the backup?
رجّع|Restore
اترجعت ✓|Restored ✓
الملف ده مش نسخة من التطبيق|This file is not a backup from the app
إحنا|Us
الاسم الأول|First name
الاسم التاني|Second name
لو حد فيكم بيقبض أو بياخد مصروف البيت في يوم مختلف، اكتبه هنا (المصروف اليومي بتاعه هيتحسب لحد اليوم ده):|If one of you is paid on a different day, enter it here (their daily amount runs to that day):
يوم §|§'s day
زي فوق|same as above
المزامنة|Sync
البيانات في ريبو Private على GitHub، متشفّرة:|The data is in a private GitHub repository, encrypted:
زامن دلوقتي|Sync now
وضع التجربة|Trial mode
البيانات دلوقتي على الجهاز ده بس. عشان تبقى بينكم انتم الاتنين، اعمل خروج واتصل بـ GitHub.|The data is on this device only. To share it, sign out and connect to GitHub.
الأمان|Security
كل بياناتكم متشفّرة على الموبايل قبل ما تترفع. من غير كلمة السر محدش يقدر يقراها، ولا حتى إحنا.|Everything is encrypted on the phone before upload. Without the passphrase nobody can read it, not even us.
قفل برقم سري (للموبايل ده بس)|PIN lock (this phone only)
رقم جديد|New PIN
رقم سري|PIN
4 لـ 8 أرقام|4 to 8 digits
اكتبه تاني|Repeat it
غيّر الرقم|Change PIN
شغّل القفل|Turn on the lock
الغي الفتح بالبصمة|Turn off fingerprint
افتح بالبصمة كمان|Also open with fingerprint
الغي الرقم السري|Remove the PIN
اقفل التطبيق على الجهاز ده|Lock the app on this device
اتزامن ✓|Synced ✓
ماتزامنش، اتأكد من النت|Not synced, check the internet
الرقم لازم يبقى من 4 لـ 8 أرقام|The PIN must be 4 to 8 digits
الرقمين مش زي بعض|The two PINs differ
القفل اشتغل ✓|Lock is on ✓
تلغي الرقم السري؟|Remove the PIN?
الغيه|Remove
البصمة ماتفعّلتش|Fingerprint was not turned on
اكتب الرقم السري|Enter your PIN
بصمة|Finger
نسيت الرقم؟|Forgot the PIN?
غلط كتير، استنى § ثانية|Too many tries, wait § seconds
الرقم غلط|Wrong PIN
هتخرج من التطبيق على الجهاز ده، وتدخل تاني بمفتاح GitHub وكلمة سر التشفير. تكمّل؟|You will be signed out on this device and will need the GitHub token and passphrase again. Continue?
أيوه|Yes
لأ|No
كاش|Cash
بنك|Bank
محفظة موبايل|Mobile wallet
كريدت|Credit card
توفير / شهادات|Savings
أنا|Me
شريكي|Partner
`;

const exact = new Map();
const patterns = [];
for (const line of T.split('\n')) {
  const [ar, en] = line.split('|');
  if (en === undefined) continue;
  const key = ar.trim();
  if (!key.includes('§')) { if (!exact.has(key)) exact.set(key, en.trim()); continue; }
  const re = new RegExp('^' + key.split('§').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$', 's');
  patterns.push({ re, en: en.trim(), fixed: key.replace(/§/g, '').length });
}
// the most specific sentence first
patterns.sort((a, b) => b.fixed - a.fixed);

function find(s) {
  if (exact.has(s)) return exact.get(s);
  for (const { re, en } of patterns) {
    const m = s.match(re);
    if (!m) continue;
    let i = 0;
    return en.replace(/§(\d?)/g, (_, n) => tr(m[n ? +n : ++i]));
  }
  if (s.includes(' · ')) return s.split(' · ').map(tr).join(' · ');
  // an icon before the words
  const icon = s.match(/^(\p{Extended_Pictographic}️?)\s+(.+)$/u);
  if (icon) { const rest = find(icon[2]); if (rest !== null) return icon[1] + ' ' + rest; }
  return null;
}

export function tr(text) {
  if (lang !== 'en' || !text) return text;
  const s = text.replace(/\s+/g, ' ').trim();
  if (!s) return text;
  const out = find(s) ?? s;
  const done = out.replace(/ج\.م/g, 'EGP');
  return done === s ? text : text.match(/^\s*/)[0] + done + text.match(/\s*$/)[0];
}

const ATTRS = ['placeholder', 'aria-label'];
function walk(node) {
  if (node.nodeType === 3) {
    if (node.parentElement?.closest('textarea, script, style')) return;
    const next = tr(node.data);
    if (next !== node.data) node.data = next;
    return;
  }
  if (node.nodeType !== 1) return;
  for (const a of ATTRS) {
    const v = node.getAttribute(a);
    if (v) { const next = tr(v); if (next !== v) node.setAttribute(a, next); }
  }
  node.childNodes.forEach(walk);
}

export function startTranslation() {
  if (lang !== 'en') return;
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else walk(m.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

// ---------- category names in both languages ----------
// Only everyday words; anything else (people, places) is shown as written.
const WORDS = `
water|المياه
water bill|فاتورة المياه
electricity|الكهربا
rent|الإيجار
services|خدمات
stuff|حاجات
grocery|بقالة
groceries|بقالة
maintenance|صيانة
cafe|كافيه
entertainment|ترفيه
my home|البيت
gas|الغاز
internet|النت
expenses|مصاريف
guard & maintenance|البواب والصيانة
fast food|أكل جاهز
new stuff|حاجات جديدة
phone bill|فاتورة الموبايل
telephone|التليفون
parking|الركنة
transportation|المواصلات
bus|أتوبيس
uber|أوبر
taxi|تاكسي
high speed rail|القطر السريع
airplane|طيران
education|التعليم
stationery|أدوات مكتبية
school uniform|لبس المدرسة
shool uniform|لبس المدرسة
personal|شخصي
haircut|حلاقة
iptv|IPTV
apps membership|اشتراكات التطبيقات
iqos|آيكوس
installments|أقساط
clothes|لبس
amazon|أمازون
eid money for kids|عيدية الأولاد
eid for kids|عيدية الأولاد
vape|فيب
gasoline|بنزين
garage|الجراج
car wash|غسيل العربية
accessories|إكسسوارات
car licence|رخصة العربية
license renewal|تجديد الرخصة
spare parts|قطع غيار
buy it.|شرا العربية
medical|العلاج
medicine|الدوا
physical checkup|تحاليل وكشف
doctor|الدكتور
hospital|المستشفى
lend|سلف
pocket money|مصروف شخصي
gold|دهب
gold bars & coins|سبائك وعملات دهب
gold coin|جنيه دهب
gold bar|سبيكة دهب
gifts|هدايا
birthday|عيد ميلاد
income|الدخل
salary|المرتب
accommodation|بدل السكن
bonus|المكافأة
solar income|دخل الطاقة الشمسية
investment|الاستثمار
time deposit|وديعة
stock|أسهم
futures|عقود آجلة
funds|صناديق
pay|دفع
card refuel|شحن الكارت
أكل وبقالة|Food and groceries
مطاعم وكافيهات|Restaurants and cafes
مواصلات وبنزين|Transport and fuel
فواتير ومرافق|Bills and utilities
إيجار وسكن|Rent and housing
صحة ودوا|Health
لبس|Clothes
خروج وترفيه|Outings
هدايا ومناسبات|Gifts and occasions
تعليم|Education
بيت وصيانة|Home repairs
أقساط وجمعيات|Instalments
سفر وإجازات|Travel
تانية|Other
مرتب|Salary
شغل إضافي|Extra work
هدية|Gift
`;
const words = new Map(WORDS.trim().split('\n').map((l) => l.split('|')));
const PATTERNS_AR = [[/^(.+) school$/i, 'مدرسة $1'], [/^(.+) bus$/i, 'باص $1'], [/^(.+) nursery$/i, 'حضانة $1']];
const EMOJIS = /\p{Extended_Pictographic}️?/gu;

// An export can turn an emoji into question marks or "unknown character" boxes; drop those.
export const cleanName = (s) => String(s || '').replace(/[�\p{Co}\p{Cs}]+/gu, '').replace(/(^|\s)\?+(?=\s|$)/g, '$1').replace(/\?+$/, '').replace(/\s+/g, ' ').trim();

// one part of a category name, in the current language
export function word(part, arabic) {
  part = cleanName(part);
  // category names stay as they were written (usually English, from AndroMoney): translating them read badly
  if (lang === 'ar') return part;
  const emojis = part.match(EMOJIS)?.join('') || '';
  const plain = part.replace(EMOJIS, '').replace(/\s+/g, ' ').trim();
  const key = plain.toLowerCase();
  let out = words.get(key);
  // the dictionary goes both ways; only use it towards the language on screen
  if (out && /[؀-ۿ]/.test(out) !== (lang === 'ar') && !/^iptv$/i.test(out)) out = null;
  if (!out && lang === 'ar') {
    const p = PATTERNS_AR.find(([re]) => re.test(plain));
    if (p) out = plain.replace(p[0], p[1]);
  }
  return out ? (emojis ? `${out} ${emojis}` : out) : part;
}

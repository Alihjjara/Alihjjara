# 📚 تطبيق علّمني (Allimni)

### المنصة التعليمية الذكية لطلاب جامعة حلب

<p align="center">
  <img src="https://img.shields.io/badge/Flutter-3.x-02569B?logo=flutter" />
  <img src="https://img.shields.io/badge/Dart-3.x-0175C2?logo=dart" />
  <img src="https://img.shields.io/badge/Platform-Android%20|%20iOS-success" />
  <img src="https://img.shields.io/badge/License-Proprietary-red" />
</p>

---

## 🎯 نظرة عامة

**علّمني** هو تطبيق موبايل تعليمي مبني بـ Flutter يستهدف طلاب جامعة حلب في سوريا. يحوّل التطبيق المواد الجامعية الخام (PDF/صور/نص) إلى محاضرات تفاعلية منظمة باستخدام الذكاء الاصطناعي، مع ميزات متقدمة مثل القراءة الصوتية، مساعد AI تفاعلي، آلة حاسبة علمية، ولوحة رسم بالقلم.

## ✨ الميزات الرئيسية

### للطالب:
- 📖 **محاضرات ذكية** - محتوى منسق يدعم العربية + الإنجليزية + المعادلات الرياضية
- 🤖 **مساعد AI** - شات بوت داخل كل محاضرة للشرح والإجابة
- 🔊 **قراءة صوتية** - استمع للمحاضرات بصوت عربي واضح
- ✏️ **رسم بالقلم** - ارسم سؤالك وأرسله للـ AI
- 🧮 **آلة حاسبة علمية** - مدمجة داخل المحاضرة
- 💬 **دردشة طلابية** - غرف دردشة لكل كلية ومادة
- 🎟️ **أكواد تفعيل** - ادفع عبر الشام كاش واحصل على كود

### للأدمن:
- ➕ **إضافة مواد** - رفع محتوى خام (PDF/صور/نص)
- 🤖 **معالجة AI** - تحويل تلقائي إلى محاضرات منظمة
- 🎟️ **توليد أكواد** - إنشاء أكواد تفعيل للطلاب
- 👥 **إدارة مستخدمين** - عرض وإدارة حسابات الطلاب
- ⚙️ **إعدادات AI** - تخصيص النماذج والتعليمات

## 🏗️ هيكل المشروع

```
allimni_app/
├── lib/
│   ├── main.dart                          # نقطة الدخول
│   ├── app/
│   │   ├── app.dart                       # إعداد التطبيق
│   │   └── app_router.dart                # نظام التنقل (go_router)
│   │
│   ├── core/
│   │   ├── theme/
│   │   │   ├── app_colors.dart            # نظام الألوان (أزرق أكاديمي)
│   │   │   ├── app_theme.dart             # ثيم Material 3 (فاتح + داكن)
│   │   │   └── app_typography.dart        # نظام الخطوط (Cairo + Inter)
│   │   ├── constants/
│   │   │   └── app_data.dart              # ⭐ بيانات جامعة حلب الحقيقية
│   │   └── widgets/
│   │       └── main_shell.dart            # Shell + Bottom Navigation
│   │
│   ├── features/
│   │   ├── auth/                          # المصادقة (تسجيل دخول/خروج)
│   │   │   ├── domain/models/             # UserModel
│   │   │   └── presentation/
│   │   │       ├── screens/               # Splash, Onboarding, Login, Register
│   │   │       └── cubit/                 # AuthCubit
│   │   │
│   │   ├── home/                          # الصفحة الرئيسية
│   │   │   └── presentation/screens/      # HomeScreen, SearchScreen
│   │   │
│   │   ├── faculty/                       # الكليات
│   │   │   ├── domain/models/             # UniversityModel, FacultyModel
│   │   │   └── presentation/
│   │   │       ├── screens/               # FacultyScreen
│   │   │       └── cubit/                 # FacultyCubit
│   │   │
│   │   ├── department/                    # الأقسام
│   │   │   ├── domain/models/             # DepartmentModel
│   │   │   └── presentation/screens/      # DepartmentScreen
│   │   │
│   │   ├── subject/                       # المواد
│   │   │   ├── domain/models/             # AcademicYearModel, SubjectModel
│   │   │   └── presentation/screens/      # YearSubjects, SubjectDetail
│   │   │
│   │   ├── lecture/                       # ⭐ المحاضرة (الأهم!)
│   │   │   ├── domain/models/             # LectureModel
│   │   │   └── presentation/
│   │   │       ├── screens/               # LectureScreen
│   │   │       └── widgets/
│   │   │           ├── ai_chat/           # 🤖 مساعد AI (Overlay + Cubit)
│   │   │           ├── audio_player/      # 🔊 قراءة صوتية
│   │   │           ├── calculator/        # 🧮 آلة حاسبة علمية
│   │   │           └── drawing_canvas/    # ✏️ لوحة رسم
│   │   │
│   │   ├── chat/                          # الدردشة
│   │   │   └── presentation/screens/      # ChatScreen, ChatRoomScreen
│   │   │
│   │   ├── payment/                       # الدفع والأكواد
│   │   │   └── presentation/
│   │   │       ├── screens/               # PaymentScreen
│   │   │       └── cubit/                 # PaymentCubit
│   │   │
│   │   ├── admin/                         # لوحة الأدمن
│   │   │   └── presentation/
│   │   │       ├── screens/
│   │   │       │   ├── dashboard/         # AdminDashboardScreen
│   │   │       │   ├── add_subject/       # AddSubjectScreen
│   │   │       │   ├── manage_codes/      # ManageCodesScreen
│   │   │       │   ├── manage_users/      # ManageUsersScreen
│   │   │       │   └── ai_settings/       # AISettingsScreen
│   │   │       └── cubit/                 # AdminCubit
│   │   │
│   │   └── settings/                      # الإعدادات
│   │       └── presentation/screens/      # SettingsScreen
│   │
│   └── services/
│       ├── ai_service.dart                # خدمة AI (متعددة النماذج)
│       ├── tts_service.dart               # خدمة القراءة الصوتية
│       └── auth_service.dart              # خدمة المصادقة
│
├── assets/                                # الصور والأيقونات والخطوط
├── pubspec.yaml                           # إعدادات المشروع والمكتبات
└── README.md                              # هذا الملف
```

## 📊 بيانات جامعة حلب (الحقيقية)

### الكليات المدعومة (4):

| الكلية | عدد الأقسام | السنة الدراسية |
|--------|------------|----------------|
| 🖥️ الهندسة المعلوماتية | 4 | 5 سنوات |
| 🏗️ الهندسة المدنية | 8 | 5 سنوات |
| ⚡ الهندسة الكهربائية والإلكترونية | 8 | 5 سنوات |
| ⚙️ الهندسة الميكانيكية | 9 | 5 سنوات |

### الأقسام بالتفصيل (29 قسم):

<details>
<summary><b>كلية الهندسة المعلوماتية (4 أقسام)</b></summary>

1. قسم النظم والشبكات الحاسوبية
2. قسم هندسة البرمجيات ونظم المعلومات
3. قسم الذكاء الصنعي واللغات الطبيعية
4. قسم العلوم الأساسية (هندسة معلوماتية)
</details>

<details>
<summary><b>كلية الهندسة المدنية (8 أقسام)</b></summary>

1. قسم الهندسة الإنشائية
2. قسم الهندسة الجيوتكنيكية
3. قسم الهندسة المائية
4. قسم الهندسة الطبوغرافية
5. قسم هندسة النقل والمواصلات
6. قسم الهندسة البيئية
7. قسم الإدارة الهندسية والإنشاء
8. قسم العلوم الأساسية (الهندسة المدنية)
</details>

<details>
<summary><b>كلية الهندسة الكهربائية والإلكترونية (8 أقسام)</b></summary>

1. قسم الهندسة الإلكترونية
2. قسم هندسة الاتصالات
3. قسم هندسة الحواسيب
4. قسم هندسة التحكم والأتمتة
5. قسم هندسة الميكاترونيكس
6. قسم هندسة نظم القدرة الكهربائية
7. قسم هندسة القيادة الكهربائية
8. قسم العلوم الأساسية (الهندسة الكهربائية والإلكترونية)
</details>

<details>
<summary><b>كلية الهندسة الميكانيكية (9 أقسام)</b></summary>

1. قسم هندسة الطاقة الميكانيكية
2. قسم هندسة التصميم والإنتاج
3. قسم ميكانيك الغزل والنسيج
4. قسم الهندسة الصناعية
5. قسم علم المواد الهندسية
6. قسم هندسة الطيران
7. قسم الهندسة النووية
8. قسم هندسة الآلات الزراعية
9. قسم العلوم الأساسية (الهندسة الميكانيكية)
</details>

## 🚀 كيفية إعداد المشروع

### المتطلبات:
- Flutter SDK 3.x
- Dart SDK 3.x
- Android Studio / VS Code
- Xcode (لـ iOS)

### الخطوات:

```bash
# 1. إنشاء ملفات المنصة (Android + iOS)
cd allimni_app
flutter create --project-name allimni_app --org com.allimni .

# 2. تثبيت المكتبات
flutter pub get

# 3. تشغيل التطبيق
flutter run
```

## 🎨 التصميم

| العنصر | القيمة |
|--------|--------|
| **اللون الأساسي** | أزرق أكاديمي `#1565C0` |
| **لون التمييز** | ذهبي `#FF8F00` |
| **الخط العربي** | Cairo |
| **الخط الإنجليزي** | Inter |
| **نمط التصميم** | Material 3 |
| **اتجاه النص** | RTL (من اليمين لليسار) |

## 🛠️ المكتبات المستخدمة

| المكتبة | الاستخدام |
|---------|-----------|
| `flutter_bloc` | إدارة الحالة |
| `go_router` | التنقل بين الشاشات |
| `google_fonts` | الخطوط |
| `flutter_tts` | القراءة الصوتية |
| `flutter_math_fork` | عرض المعادلات |
| `hive` | قاعدة بيانات محلية |
| `dio` | طلبات HTTP |
| `equatable` | مقارنة النماذج |

## 🤝 المساهمة

هذا المشروع خاص (Proprietary). للمزيد من المعلومات تواصل مع مالك المشروع.

## 📄 الترخيص

جميع الحقوق محفوظة © 2026 - علّمني

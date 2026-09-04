import '../../features/faculty/domain/models/university_model.dart';
import '../../features/faculty/domain/models/faculty_model.dart';
import '../../features/department/domain/models/department_model.dart';
import '../../features/subject/domain/models/academic_year_model.dart';

/// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
/// 📚 البيانات الحقيقية لجامعة حلب
/// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
///
/// تحتوي على:
/// - جامعة حلب
/// - 4 كليات هندسية
/// - الأقسام الحقيقية لكل كلية (من مصادر موثوقة)
/// - 5 سنوات دراسية لكل قسم
///
class AppData {
  AppData._();

  // ╔═══════════════════════════════════════╗
  // ║        🏛️ جامعة حلب                  ║
  // ╚═══════════════════════════════════════╝
  static const University university = University(
    id: 'univ_aleppo',
    name: 'جامعة حلب',
    description: 'جامعة حكومية تقع في حلب شمالي سوريا، وهي ثاني أكبر جامعة في سوريا بعد جامعة دمشق',
    location: 'حلب، سوريا',
  );

  // ╔═══════════════════════════════════════╗
  // ║        🏛️ الكليات (4 كليات)          ║
  // ╚═══════════════════════════════════════╝
  static const List<FacultyModel> faculties = [
    FacultyModel(
      id: 'fac_informatics',
      name: 'كلية الهندسة المعلوماتية',
      icon: 'computer',
      description: 'تأسست عام 2000م، تمنح درجة الإجازة في الهندسة المعلوماتية بعد دراسة مدتها خمس سنوات',
      universityId: 'univ_aleppo',
      departmentsCount: 4,
    ),
    FacultyModel(
      id: 'fac_civil',
      name: 'كلية الهندسة المدنية',
      icon: 'building',
      description: 'تسعى لإعداد مهندسين ذو كفاءات عالية في مجال علوم الهندسة المدنية',
      universityId: 'univ_aleppo',
      departmentsCount: 8,
    ),
    FacultyModel(
      id: 'fac_electrical',
      name: 'كلية الهندسة الكهربائية والإلكترونية',
      icon: 'electric',
      description: 'تأسست عام 1983 بعد فصلها عن كلية الهندسة الميكانيكية والكهربائية',
      universityId: 'univ_aleppo',
      departmentsCount: 8,
    ),
    FacultyModel(
      id: 'fac_mechanical',
      name: 'كلية الهندسة الميكانيكية',
      icon: 'mechanical',
      description: 'أُحدثت عام 1983 م حيث فصلت عن كلية الهندسة الميكانيكية والكهربائية',
      universityId: 'univ_aleppo',
      departmentsCount: 9,
    ),
  ];

  // ╔═══════════════════════════════════════╗
  // ║   📂 الأقسام - كلية الهندسة المعلوماتية ║
  // ╚═══════════════════════════════════════╝
  static const List<DepartmentModel> informaticsDepartments = [
    DepartmentModel(
      id: 'dept_inf_networks',
      name: 'قسم النظم والشبكات الحاسوبية',
      description: 'يتخصص في شبكات الحاسوب وأنظمة التشغيل والأمن السيبراني',
      facultyId: 'fac_informatics',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_inf_software',
      name: 'قسم هندسة البرمجيات ونظم المعلومات',
      description: 'يتخصص في تطوير البرمجيات وأنظمة المعلومات وقواعد البيانات',
      facultyId: 'fac_informatics',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_inf_ai',
      name: 'قسم الذكاء الصنعي واللغات الطبيعية',
      description: 'يتخصص في الذكاء الاصطناعي ومعالجة اللغات الطبيعية والرؤية الحاسوبية',
      facultyId: 'fac_informatics',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_inf_basic',
      name: 'قسم العلوم الأساسية (هندسة معلوماتية)',
      description: 'يُدرّس العلوم الأساسية المشتركة في السنوات الأولى',
      facultyId: 'fac_informatics',
      yearsCount: 5,
    ),
  ];

  // ╔═══════════════════════════════════════╗
  // ║   📂 الأقسام - كلية الهندسة المدنية    ║
  // ╚═══════════════════════════════════════╝
  static const List<DepartmentModel> civilDepartments = [
    DepartmentModel(
      id: 'dept_civ_structural',
      name: 'قسم الهندسة الإنشائية',
      description: 'يتخصص في تصميم وتحليل المنشآت والخرسانة المسلحة',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_geotech',
      name: 'قسم الهندسة الجيوتكنيكية',
      description: 'يتخصص في ميكانيك التربة والأساسات',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_water',
      name: 'قسم الهندسة المائية',
      description: 'يتخصص في الهيدرولوجيا والري والمنشآت المائية',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_topo',
      name: 'قسم الهندسة الطبوغرافية',
      description: 'يتخصص في المساحة والجيوديزيا ونظم المعلومات الجغرافية',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_transport',
      name: 'قسم هندسة النقل والمواصلات',
      description: 'يتخصص في الطرق والجسور والمطارات والسكك الحديدية',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_env',
      name: 'قسم الهندسة البيئية',
      description: 'يتخصص في معالجة المياه والصرف الصحي والنفايات الصلبة',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_management',
      name: 'قسم الإدارة الهندسية والإنشاء',
      description: 'يتخصص في إدارة المشاريع الهندسية والتشييد',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_civ_basic',
      name: 'قسم العلوم الأساسية (الهندسة المدنية)',
      description: 'يُدرّس العلوم الأساسية المشتركة في السنوات الأولى',
      facultyId: 'fac_civil',
      yearsCount: 5,
    ),
  ];

  // ╔═══════════════════════════════════════════════╗
  // ║   📂 الأقسام - كلية الهندسة الكهربائية         ║
  // ╚═══════════════════════════════════════════════╝
  static const List<DepartmentModel> electricalDepartments = [
    DepartmentModel(
      id: 'dept_ele_electronics',
      name: 'قسم الهندسة الإلكترونية',
      description: 'يتخصص في الدارات الإلكترونية والأنظمة الإلكترونية',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_comm',
      name: 'قسم هندسة الاتصالات',
      description: 'يتخصص في أنظمة الاتصالات السلكية واللاسلكية والشبكات',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_computers',
      name: 'قسم هندسة الحواسيب',
      description: 'يتخصص في تصميم أنظمة الحاسوب والمعالجات',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_control',
      name: 'قسم هندسة التحكم والأتمتة',
      description: 'يتخصص في أنظمة التحكم الآلي والأتمتة الصناعية',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_mechatronics',
      name: 'قسم هندسة الميكاترونيكس',
      description: 'يتخصص في الأنظمة المدمجة والروبوتات',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_power',
      name: 'قسم هندسة نظم القدرة الكهربائية',
      description: 'يتخصص في محطات الطاقة ونقل وتوزيع الكهرباء',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_drives',
      name: 'قسم هندسة القيادة الكهربائية',
      description: 'يتخصص في الآلات الكهربائية وأنظمة القيادة',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_ele_basic',
      name: 'قسم العلوم الأساسية (الهندسة الكهربائية والإلكترونية)',
      description: 'يُدرّس العلوم الأساسية المشتركة في السنوات الأولى',
      facultyId: 'fac_electrical',
      yearsCount: 5,
    ),
  ];

  // ╔═══════════════════════════════════════════════╗
  // ║   📂 الأقسام - كلية الهندسة الميكانيكية        ║
  // ╚═══════════════════════════════════════════════╝
  static const List<DepartmentModel> mechanicalDepartments = [
    DepartmentModel(
      id: 'dept_mech_energy',
      name: 'قسم هندسة الطاقة الميكانيكية',
      description: 'يتخصص في الديناميكا الحرارية ونقل الحرارة ومحطات الطاقة',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_production',
      name: 'قسم هندسة التصميم والإنتاج',
      description: 'يتخصص في تصميم الآلات وعمليات التصنيع',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_textile',
      name: 'قسم ميكانيك الغزل والنسيج',
      description: 'يتخصص في آلات الغزل والنسيج وصناعة الأقمشة',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_industrial',
      name: 'قسم الهندسة الصناعية',
      description: 'يتخصص في تحسين العمليات الإنتاجية وإدارة الجودة',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_materials',
      name: 'قسم علم المواد الهندسية',
      description: 'يتخصص في خصائص المواد وتطبيقاتها الهندسية',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_aero',
      name: 'قسم هندسة الطيران',
      description: 'يتخصص في تصميم الطائرات والديناميكا الهوائية',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_nuclear',
      name: 'قسم الهندسة النووية',
      description: 'يتخصص في المفاعلات النووية والتطبيقات السلمية للطاقة النووية',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_agri',
      name: 'قسم هندسة الآلات الزراعية',
      description: 'يتخصص في تصميم وتطوير الآلات والمعدات الزراعية',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
    DepartmentModel(
      id: 'dept_mech_basic',
      name: 'قسم العلوم الأساسية (الهندسة الميكانيكية)',
      description: 'يُدرّس العلوم الأساسية المشتركة في السنوات الأولى',
      facultyId: 'fac_mechanical',
      yearsCount: 5,
    ),
  ];

  // ╔═══════════════════════════════════════╗
  // ║   📅 helper: توليد السنوات لقسم     ║
  // ╚═══════════════════════════════════════╝
  static List<AcademicYearModel> getYearsForDepartment(String departmentId) {
    return List.generate(5, (index) {
      final yearNum = index + 1;
      return AcademicYearModel(
        id: '${departmentId}_y$yearNum',
        number: yearNum,
        name: 'السنة $yearNum',
        departmentId: departmentId,
      );
    });
  }

  // ╔═══════════════════════════════════════╗
  // ║   📂 helper: أقسام حسب الكلية        ║
  // ╚═══════════════════════════════════════╝
  static List<DepartmentModel> getDepartmentsForFaculty(String facultyId) {
    switch (facultyId) {
      case 'fac_informatics':
        return informaticsDepartments;
      case 'fac_civil':
        return civilDepartments;
      case 'fac_electrical':
        return electricalDepartments;
      case 'fac_mechanical':
        return mechanicalDepartments;
      default:
        return [];
    }
  }

  /// جميع الأقسام في كل الكليات
  static List<DepartmentModel> get allDepartments => [
        ...informaticsDepartments,
        ...civilDepartments,
        ...electricalDepartments,
        ...mechanicalDepartments,
      ];
}

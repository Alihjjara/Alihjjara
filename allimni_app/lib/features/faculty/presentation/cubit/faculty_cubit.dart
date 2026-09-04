import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../core/constants/app_data.dart';
import '../../faculty/domain/models/faculty_model.dart';
import '../../department/domain/models/department_model.dart';
import '../../subject/domain/models/academic_year_model.dart';

// ─── الحالات ───
abstract class FacultyState {}
class FacultyInitial extends FacultyState {}
class FacultyLoading extends FacultyState {}
class FacultyLoaded extends FacultyState {
  final List<FacultyModel> faculties;
  FacultyLoaded(this.faculties);
}
class FacultyDepartmentsLoaded extends FacultyState {
  final List<DepartmentModel> departments;
  FacultyDepartmentsLoaded(this.departments);
}
class FacultyYearsLoaded extends FacultyState {
  final List<AcademicYearModel> years;
  FacultyYearsLoaded(this.years);
}

// ─── Cubit ───
class FacultyCubit extends Cubit<FacultyState> {
  FacultyCubit() : super(FacultyInitial());

  void loadFaculties() {
    emit(FacultyLoading());
    emit(FacultyLoaded(AppData.faculties));
  }

  void loadDepartments(String facultyId) {
    emit(FacultyLoading());
    final departments = AppData.getDepartmentsForFaculty(facultyId);
    emit(FacultyDepartmentsLoaded(departments));
  }

  void loadYears(String departmentId) {
    emit(FacultyLoading());
    final years = AppData.getYearsForDepartment(departmentId);
    emit(FacultyYearsLoaded(years));
  }
}

import 'package:flutter_bloc/flutter_bloc.dart';

// ─── الحالات ───
abstract class AdminState {}
class AdminInitial extends AdminState {}
class AdminLoading extends AdminState {}
class AdminSuccess extends AdminState {
  final String message;
  AdminSuccess(this.message);
}
class AdminError extends AdminState {
  final String error;
  AdminError(this.error);
}

// ─── Cubit ───
class AdminCubit extends Cubit<AdminState> {
  AdminCubit() : super(AdminInitial());

  Future<void> processSubject({
    required String name,
    required String facultyId,
    required String departmentId,
    required int year,
    required List<String> files,
  }) async {
    emit(AdminLoading());
    await Future.delayed(const Duration(seconds: 3));
    emit(AdminSuccess('تمت المعالجة بنجاح'));
  }

  Future<void> generateCodes({
    required int count,
    required String subjectId,
    required int expiryDays,
  }) async {
    emit(AdminLoading());
    await Future.delayed(const Duration(seconds: 1));
    emit(AdminSuccess('تم توليد $count كود'));
  }
}

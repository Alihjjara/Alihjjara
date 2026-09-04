import 'package:equatable/equatable.dart';

/// نموذج السنة الدراسية
class AcademicYearModel extends Equatable {
  final String id;
  final int number;
  final String name;
  final String departmentId;

  const AcademicYearModel({
    required this.id,
    required this.number,
    required this.name,
    required this.departmentId,
  });

  @override
  List<Object?> get props => [id, number, name, departmentId];
}

import 'package:equatable/equatable.dart';

/// نموذج القسم
class DepartmentModel extends Equatable {
  final String id;
  final String name;
  final String? description;
  final String facultyId;
  final int yearsCount;

  const DepartmentModel({
    required this.id,
    required this.name,
    this.description,
    required this.facultyId,
    this.yearsCount = 5,
  });

  @override
  List<Object?> get props => [id, name, description, facultyId, yearsCount];
}

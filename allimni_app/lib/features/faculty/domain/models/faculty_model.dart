import 'package:equatable/equatable.dart';

/// نموذج الكلية
class FacultyModel extends Equatable {
  final String id;
  final String name;
  final String? icon;
  final String? description;
  final String universityId;
  final int departmentsCount;

  const FacultyModel({
    required this.id,
    required this.name,
    this.icon,
    this.description,
    required this.universityId,
    this.departmentsCount = 0,
  });

  @override
  List<Object?> get props => [id, name, icon, description, universityId];
}

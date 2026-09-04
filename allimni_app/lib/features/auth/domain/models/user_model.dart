import 'package:equatable/equatable.dart';

/// نموذج المستخدم
class UserModel extends Equatable {
  final String id;
  final String name;
  final String email;
  final String? phone;
  final String? facultyId;
  final String? departmentId;
  final int? year;
  final bool isAdmin;
  final DateTime? createdAt;
  final List<String> unlockedSubjects;

  const UserModel({
    required this.id,
    required this.name,
    required this.email,
    this.phone,
    this.facultyId,
    this.departmentId,
    this.year,
    this.isAdmin = false,
    this.createdAt,
    this.unlockedSubjects = const [],
  });

  UserModel copyWith({
    String? id,
    String? name,
    String? email,
    String? phone,
    String? facultyId,
    String? departmentId,
    int? year,
    bool? isAdmin,
    DateTime? createdAt,
    List<String>? unlockedSubjects,
  }) {
    return UserModel(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      phone: phone ?? this.phone,
      facultyId: facultyId ?? this.facultyId,
      departmentId: departmentId ?? this.departmentId,
      year: year ?? this.year,
      isAdmin: isAdmin ?? this.isAdmin,
      createdAt: createdAt ?? this.createdAt,
      unlockedSubjects: unlockedSubjects ?? this.unlockedSubjects,
    );
  }

  @override
  List<Object?> get props => [
        id,
        name,
        email,
        phone,
        facultyId,
        departmentId,
        year,
        isAdmin,
        createdAt,
        unlockedSubjects,
      ];
}

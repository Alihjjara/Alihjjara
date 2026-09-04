import 'package:equatable/equatable.dart';

/// نموذج المادة
class SubjectModel extends Equatable {
  final String id;
  final String name;
  final String? code;
  final String? professor;
  final String? description;
  final String yearId;
  final double? price;
  final int lecturesCount;
  final bool isUnlocked;
  final double? rating;
  final int? studentsCount;

  const SubjectModel({
    required this.id,
    required this.name,
    this.code,
    this.professor,
    this.description,
    required this.yearId,
    this.price,
    this.lecturesCount = 0,
    this.isUnlocked = false,
    this.rating,
    this.studentsCount,
  });

  @override
  List<Object?> get props => [
        id,
        name,
        code,
        professor,
        description,
        yearId,
        price,
        lecturesCount,
        isUnlocked,
        rating,
        studentsCount,
      ];
}

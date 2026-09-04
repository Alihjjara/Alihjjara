import 'package:equatable/equatable.dart';

/// نموذج المحاضرة - القلب النابض للتطبيق
class LectureModel extends Equatable {
  final String id;
  final String title;
  final int order;
  final String subjectId;
  final String content;
  final String? audioUrl;
  final String? summary;
  final List<String> keyPoints;
  final bool isCompleted;
  final Duration? duration;

  const LectureModel({
    required this.id,
    required this.title,
    required this.order,
    required this.subjectId,
    required this.content,
    this.audioUrl,
    this.summary,
    this.keyPoints = const [],
    this.isCompleted = false,
    this.duration,
  });

  @override
  List<Object?> get props => [
        id,
        title,
        order,
        subjectId,
        content,
        audioUrl,
        summary,
        keyPoints,
        isCompleted,
        duration,
      ];
}

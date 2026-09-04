import 'package:equatable/equatable.dart';

/// نموذج الجامعة
class University extends Equatable {
  final String id;
  final String name;
  final String? logoUrl;
  final String? description;
  final String? location;

  const University({
    required this.id,
    required this.name,
    this.logoUrl,
    this.description,
    this.location,
  });

  @override
  List<Object?> get props => [id, name, logoUrl, description, location];
}

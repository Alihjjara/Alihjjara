import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../services/ai_service.dart';

// ─── الحالات ───
abstract class AIChatState {}
class AIChatInitial extends AIChatState {}
class AIChatLoading extends AIChatState {}
class AIChatResponse extends AIChatState {
  final String message;
  AIChatResponse(this.message);
}
class AIChatError extends AIChatState {
  final String error;
  AIChatError(this.error);
}

// ─── Cubit ───
class AIChatCubit extends Cubit<AIChatState> {
  final AIService aiService;

  AIChatCubit({required this.aiService}) : super(AIChatInitial());

  Future<void> sendMessage({
    required String message,
    required String lectureContext,
    String? selectedText,
  }) async {
    emit(AIChatLoading());
    try {
      final response = await aiService.chat(
        message: message,
        lectureContext: lectureContext,
        selectedText: selectedText,
      );
      emit(AIChatResponse(response));
    } catch (e) {
      emit(AIChatError(e.toString()));
    }
  }
}

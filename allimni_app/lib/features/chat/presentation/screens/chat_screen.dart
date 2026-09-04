import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';

class ChatScreen extends StatelessWidget {
  const ChatScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('دردشة الطلاب'),
        actions: [
          IconButton(
            icon: const Icon(Icons.search_rounded),
            onPressed: () {},
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // ─── غرفة عامة ───
          _ChatRoomCard(
            icon: Icons.school_rounded,
            name: 'جامعة حلب - عام',
            lastMessage: 'مرحباً بالجميع!',
            time: '5 د',
            unread: 3,
            color: AppColors.primary,
            onTap: () => context.push('/chat/room/general'),
          ),

          const SizedBox(height: 8),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 8, vertical: 8),
            child: Text('غرف الكليات', style: TextStyle(fontWeight: FontWeight.w600)),
          ),

          _ChatRoomCard(
            icon: Icons.computer_rounded,
            name: 'كلية الهندسة المعلوماتية',
            lastMessage: 'حدا عنده نوطة الرياضيات؟',
            time: '15 د',
            unread: 1,
            color: const Color(0xFF667eea),
            onTap: () => context.push('/chat/room/informatics'),
          ),
          _ChatRoomCard(
            icon: Icons.apartment_rounded,
            name: 'كلية الهندسة المدنية',
            lastMessage: 'موعد الامتحان تغير؟',
            time: 'ساعة',
            unread: 0,
            color: const Color(0xFFf093fb),
            onTap: () => context.push('/chat/room/civil'),
          ),
          _ChatRoomCard(
            icon: Icons.electrical_services_rounded,
            name: 'كلية الهندسة الكهربائية',
            lastMessage: 'شكراً على الشرح!',
            time: '3 س',
            unread: 0,
            color: const Color(0xFF4facfe),
            onTap: () => context.push('/chat/room/electrical'),
          ),
          _ChatRoomCard(
            icon: Icons.precision_manufacturing_rounded,
            name: 'كلية الهندسة الميكانيكية',
            lastMessage: 'مبروك النجاح 🎉',
            time: 'يوم',
            unread: 0,
            color: const Color(0xFF43e97b),
            onTap: () => context.push('/chat/room/mechanical'),
          ),
        ],
      ),
    );
  }
}

class _ChatRoomCard extends StatelessWidget {
  final IconData icon;
  final String name;
  final String lastMessage;
  final String time;
  final int unread;
  final Color color;
  final VoidCallback onTap;

  const _ChatRoomCard({
    required this.icon,
    required this.name,
    required this.lastMessage,
    required this.time,
    required this.unread,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: AppColors.softShadow,
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: color.withOpacity(0.15),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: color),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    lastMessage,
                    style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(time, style: TextStyle(fontSize: 11, color: AppColors.textHint)),
                if (unread > 0) ...[
                  const SizedBox(height: 4),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      '$unread',
                      style: const TextStyle(color: Colors.white, fontSize: 10),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

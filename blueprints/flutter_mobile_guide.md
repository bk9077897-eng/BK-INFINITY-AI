# BK INFINITY AI — Flutter Android Architecture Guide

## Recommended Project Structure
```text
lib/
  main.dart
  core/
    theme/infinity_theme.dart       # Obsidian #06050A + Neon Violet #8B5CF6 Material 3 theme
    api/bk_api_client.dart          # Bearer JWT client communicating only with your backend
    storage/secure_session.dart     # flutter_secure_storage for tokens (never SharedPreferences)
  features/
    auth/
    image_studio/
    video_studio/
    prompt_studio/
    character_studio/
    templates/
    gallery/
    wallet/
    marketplace/
    admin/
```

## Key Dependencies (`pubspec.yaml`)
- `flutter_riverpod` — state management
- `go_router` — typed navigation with bottom navigation bar
- `dio` — HTTP client with timeout, retry & bearer auth interceptor
- `flutter_secure_storage` — encrypted token storage
- `video_player` & `chewie` — generated video playback
- `cached_network_image` — gallery media caching
- `supabase_flutter` — optional direct Supabase Auth integration

## Minimal Dart API Client
```dart
import 'package:dio/dio.dart';

class BkApiClient {
  BkApiClient({required String baseUrl, required String? Function() getToken})
      : _dio = Dio(BaseOptions(
          baseUrl: baseUrl,
          connectTimeout: const Duration(seconds: 20),
          receiveTimeout: const Duration(minutes: 5),
        )) {
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) {
        final token = getToken();
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
    ));
  }

  final Dio _dio;

  Future<Map<String, dynamic>> generateImage({
    required String prompt,
    required String aspectRatio,
    String resolution = '1K',
  }) async {
    final res = await _dio.post('/api/ai/image', data: {
      'prompt': prompt,
      'aspectRatio': aspectRatio,
      'resolution': resolution,
    });
    return Map<String, dynamic>.from(res.data);
  }
}
```

## Security Rules for Android Builds
- Never bundle `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` inside the APK.
- Always route AI generation, credit deductions, and payment verification through your backend API.
- Pass backend base URLs via `--dart-define=API_BASE_URL=https://api.your-domain.com`.

나유니랑 학습관리 1.15.20 - 대용량 데이터 저장 개선 소스

이 패키지는 아직 설치 EXE가 아니라 Windows용 빌드 소스입니다.

Windows에서 직접 설치파일(EXE) 만들기:
1. Node.js 22 LTS 설치: https://nodejs.org/
2. ZIP을 압축 해제합니다.
3. build_windows.bat를 더블클릭합니다. (테스트와 설치파일 빌드가 한 번에 진행됩니다.)
4. 빌드가 성공하면 dist 폴더에서 설치파일을 확인합니다.

주의:
- 기존 프로그램을 삭제하거나 기존 데이터 폴더를 지우지 마세요.
- 기존 wrongNoteData.json은 최초 압축 저장 시에도 삭제하지 않고 남겨둡니다.
- 압축 저장은 gzip이며, 반복 이미지 저장 최적화는 저장 파일 내부에 적용되고 읽기 시 기존 화면용 JSON 구조로 복원됩니다.
- 실제 데이터의 읽기/변환/복원 벤치마크와 저장 핵심 테스트는 수행했지만, 아직 Windows 설치/실행 시험은 완료되지 않았습니다.

GitHub Actions를 통한 Windows 빌드 (사용자 PC에서 Windows 빌드가 어려운 경우):
1. GitHub에 새 저장소를 만들고 이 폴더의 파일을 저장소에 업로드합니다.
2. 저장소의 Actions 탭에서 'Build Windows installer' workflow를 선택합니다.
3. Run workflow를 실행하거나 main/master에 push합니다.
4. 실행이 성공하면 해당 실행 페이지 하단의 Artifacts에서 'Nayuni-Learning-Manager-Windows-Installer'를 다운로드합니다.
5. EXE를 기존 프로그램과 같은 PC에 설치하기 전, 기존 데이터 폴더를 별도로 복사해 백업합니다.

[데이터 분석 도구]
- compact_wrongnote_data.py: image/images 필드의 동일 데이터 중복 정리, 별도 JSON 생성.
- analyze_duplicate_images.py: 이미지 중복 조사 보고서 생성.
- real-data-benchmark.js: 입력 JSON 읽기 전용 벤치마크.
  실행: node real-data-benchmark.js <wrongNoteData.json>

원본 데이터를 직접 교체하는 도구는 아닙니다. 반드시 백업을 먼저 확보하세요.

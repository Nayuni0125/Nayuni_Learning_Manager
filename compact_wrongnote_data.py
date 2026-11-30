#!/usr/bin/env python3
"""Safely compact duplicate image/images fields in Nayuni Learning Manager JSON.
Never overwrites the input. Writes a separate output, validates it, and reports savings.
"""
import argparse, json, os, tempfile

def walk(value):
    removed_chars = objects = 0
    if isinstance(value, dict):
        image = value.get('image')
        images = value.get('images')
        if isinstance(image, str) and image and isinstance(images, list) and len(images) == 1 and images[0] == image:
            removed_chars += len(image); objects += 1; value['images'] = []
        for child in value.values():
            c, n = walk(child); removed_chars += c; objects += n
    elif isinstance(value, list):
        for child in value:
            c, n = walk(child); removed_chars += c; objects += n
    return removed_chars, objects

def validate(data):
    required = ('students', 'books', 'wrongs', 'problems')
    if not isinstance(data, dict) or any(not isinstance(data.get(k), list) for k in required):
        raise ValueError('필수 데이터 구조(students/books/wrongs/problems)가 올바르지 않습니다.')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('source'); ap.add_argument('output')
    args=ap.parse_args()
    src=os.path.abspath(args.source); dst=os.path.abspath(args.output)
    if src==dst: raise SystemExit('원본과 출력 경로는 같을 수 없습니다. 원본을 덮어쓰지 않습니다.')
    if os.path.exists(dst): raise SystemExit('출력 파일이 이미 존재합니다. 덮어쓰지 않습니다: '+dst)
    with open(src,'r',encoding='utf-8') as f: data=json.load(f)
    validate(data)
    before=os.path.getsize(src); removed,objects=walk(data)
    payload=json.dumps(data,ensure_ascii=False,separators=(',',':'))
    with open(dst,'x',encoding='utf-8') as f: f.write(payload)
    # Read back from disk and validate before considering the output successful.
    with open(dst,'r',encoding='utf-8') as f: checked=json.load(f)
    validate(checked)
    after=os.path.getsize(dst)
    print(f'원본 크기: {before/1048576:.2f} MiB')
    print(f'출력 크기: {after/1048576:.2f} MiB')
    print(f'감소량: {(before-after)/1048576:.2f} MiB ({(before-after)/before*100:.1f}%)')
    print(f'중복 이미지 필드 정리: {objects}개')
    print('검증: 통과')
    print('원본 파일은 변경하지 않았습니다.')
if __name__=='__main__': main()

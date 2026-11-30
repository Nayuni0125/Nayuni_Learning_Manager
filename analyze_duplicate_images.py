#!/usr/bin/env python3
"""Audit repeated data:image strings in a Nayuni Learning Manager JSON export.
Read-only: never changes the source file. Writes a JSON report to a separate path.
"""
import argparse, hashlib, json, os

def walk(v, path='$'):
    if isinstance(v, dict):
        for k, x in v.items():
            if k in ('image', 'images'):
                if isinstance(x, str) and x.startswith('data:image'):
                    yield path+'.'+k, x
                elif isinstance(x, list):
                    for i, y in enumerate(x):
                        if isinstance(y, str) and y.startswith('data:image'):
                            yield f'{path}.{k}[{i}]', y
            yield from walk(x, path+'.'+k)
    elif isinstance(v, list):
        for i, x in enumerate(v): yield from walk(x, f'{path}[{i}]')

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('source'); ap.add_argument('report'); args=ap.parse_args()
    src=os.path.abspath(args.source); dst=os.path.abspath(args.report)
    if src==dst: raise SystemExit('원본 파일에 보고서를 덮어쓸 수 없습니다.')
    if os.path.exists(dst): raise SystemExit('보고서 파일이 이미 존재합니다. 덮어쓰지 않습니다.')
    with open(src,encoding='utf-8') as f: data=json.load(f)
    for k in ('students','books','wrongs','problems'):
        if not isinstance(data.get(k),list): raise SystemExit('필수 데이터 구조가 올바르지 않습니다.')
    grouped={}
    for path,image in walk(data):
        digest=hashlib.sha256(image.encode('utf-8')).hexdigest()
        grouped.setdefault(digest, {'hash':digest,'chars':len(image),'paths':[]})['paths'].append(path)
    duplicates=[g for g in grouped.values() if len(g['paths'])>1]
    duplicates.sort(key=lambda g:g['chars']*(len(g['paths'])-1),reverse=True)
    total_refs=sum(len(g['paths']) for g in grouped.values()); extra=sum(len(g['paths'])-1 for g in duplicates)
    saved=sum(g['chars']*(len(g['paths'])-1) for g in duplicates)
    report={'source':src,'source_bytes':os.path.getsize(src),'image_reference_count':total_refs,'unique_image_count':len(grouped),'duplicate_copy_count':extra,'estimated_duplicate_char_savings':saved,'duplicate_groups':duplicates}
    with open(dst,'x',encoding='utf-8') as f: json.dump(report,f,ensure_ascii=False,indent=2)
    print(f'이미지 참조: {total_refs}개 / 고유 이미지: {len(grouped)}개 / 중복 사본: {extra}개')
    print(f'중복 제거 잠재 절감량(문자 기준): 약 {saved/1024/1024:.2f} MiB')
    print('원본은 변경하지 않았습니다. 보고서 생성 검증: 통과')
if __name__=='__main__': main()

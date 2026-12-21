#!/usr/bin/env python3
"""校验模板式批阅 Markdown 八项顺序及可选 JSON 评分记录。仅检查形式。"""
import argparse
import json
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path


def number(value):
    if value is None or isinstance(value, bool):
        raise ValueError("需要明确的数字分值")
    result = Decimal(str(value))
    if not result.is_finite() or result < 0:
        raise ValueError("分值必须为有限非负数")
    return result


def check(md, record=None):
    errors = []
    # 排除围栏代码中的伪标题
    lines, in_code = [], False
    for line in md.splitlines():
        if re.match(r"^\s*(```|~~~)", line):
            in_code = not in_code
            continue
        if not in_code:
            lines.append(line)
    ids, parts = [], {}
    current = None
    for line in lines:
        match = re.match(r"^##\s+第\s*(\d+(?:[.、-]\d+)?)\s*题", line)
        if match:
            current = match.group(1)
            if current in parts:
                errors.append(f"重复题号：{current}")
            ids.append(current)
            parts[current] = []
        elif re.match(r"^#{1,2}\s+", line):
            current = None
        elif current is not None:
            section = re.match(r"^###\s+([1-8])\s*[-、.．]", line)
            if section:
                parts[current].append(int(section.group(1)))
    if not ids:
        errors.append("没有发现模板式题目标题")
    for qid, sections in parts.items():
        if sections != list(range(1,9)):
            errors.append(f"第{qid}题八项缺失、重复或顺序错误：{sections}")
    if record is not None:
        try:
            rows = record["questions"]
            score_ids = [str(q["id"]) for q in rows]
            if score_ids != ids:
                errors.append("评分记录题号或顺序与 Markdown 不一致")
            sums = [Decimal(0), Decimal(0)]
            pending = False
            for q in rows:
                if q.get("max") is None or q.get("earned") is None:
                    pending = True
                    if q.get("max") is not None:
                        number(q["max"])
                    if q.get("earned") is not None:
                        number(q["earned"])
                    continue
                m, e = number(q["max"]), number(q["earned"])
                if e > m:
                    errors.append(f"第{q['id']}题实得超过满分")
                sums[0] += m
                sums[1] += e
                criteria = q.get("criteria", [])
                if criteria:
                    cm = ce = Decimal(0)
                    for c in criteria:
                        a, b = number(c["max"]), number(c["earned"])
                        if b > a:
                            errors.append(f"第{q['id']}题得分点实得超过满分")
                        cm += a
                        ce += b
                    if (cm, ce) != (m, e):
                        errors.append(f"第{q['id']}题细分与题目总分不一致")
            if not pending:
                for key, expected in zip(("total_max", "total_earned"), sums):
                    if number(record[key]) != expected:
                        errors.append(f"{key} 合计不一致")
            elif record.get("total_earned") is not None:
                errors.append("存在待核题，不应填确定总实得")
        except (ValueError, InvalidOperation, KeyError, TypeError) as exc:
            errors.append(f"评分记录无效：{exc}")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review", type=Path)
    parser.add_argument("--scores", type=Path)
    args = parser.parse_args()
    try:
        md = args.review.read_text(encoding="utf-8-sig")
        scores = json.loads(args.scores.read_text(encoding="utf-8-sig")) if args.scores else None
        errors = check(md, scores)
    except (OSError, ValueError) as exc:
        errors = [str(exc)]
    if errors:
        for err in errors:
            print("ERROR:", err)
        return 1
    print("PASS: 八项结构及已提供的评分记录通过形式校验（仍需专业复核）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

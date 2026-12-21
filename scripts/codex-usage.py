"""Aggregate local Codex usage events without exporting conversation contents."""
import argparse
import collections
import datetime
import json
import pathlib
import re

FIELDS = ('input_tokens', 'cached_input_tokens', 'cache_write_input_tokens',
          'output_tokens', 'reasoning_output_tokens', 'total_tokens')
VALIDATIONS = ('npm test', 'npm run typecheck', 'npm run build')
DELEGATIONS = ('spawn_agent', 'followup_task', 'send_message_to_thread', 'create_thread')


def norm(path):
    return str(path).replace('\\', '/').rstrip('/').casefold()


def inside(path, project):
    return norm(path) == norm(project) or norm(path).startswith(norm(project) + '/')


def timestamp(value):
    try:
        return datetime.datetime.fromisoformat(value.replace('Z', '+00:00'))
    except (AttributeError, ValueError):
        return None


def records(path):
    with path.open(encoding='utf-8', errors='replace') as stream:
        for line in stream:
            if not any(marker in line for marker in ('"session_meta"', '"turn_context"', '"token_count"',
                    '"task_started"', '"task_complete"', '"function_call"', '"custom_tool_call"',
                    '"context_compacted"', '"compacted"')):
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError:
                continue


def aggregate(sessions, project):
    result = {}
    for path in sorted(sessions.rglob('*.jsonl')):
        current = None
        for entry in records(path):
            payload = entry.get('payload') or {}
            kind = payload.get('type', entry.get('type'))
            if entry.get('type') == 'session_meta':
                sid = payload.get('id') or payload.get('session_id')
                current = None
                if sid and inside(payload.get('cwd', ''), project):
                    source = payload.get('source')
                    child = source.get('subagent', {}) if isinstance(source, dict) else {}
                    spawn = child.get('thread_spawn', {}) if isinstance(child, dict) else {}
                    current = result.setdefault(sid, {
                        'session': sid, 'source': payload.get('thread_source', 'unknown'),
                        'parent_session': spawn.get('parent_thread_id'), 'agent_role': spawn.get('agent_role'),
                        'start': payload.get('timestamp', ''), 'files': set(), 'usage': {},
                        'models': set(), 'turns': {}, 'tools': set(), 'delegations': set(),
                        'validations': collections.Counter(), 'seen_calls': set(),
                        'compactions': set(), 'peaks': [], 'last_by_file': {}, 'resets': 0,
                    })
                    current['files'].add(path.name)
                continue
            if current is None:
                continue
            if entry.get('type') == 'turn_context' and payload.get('model'):
                current['models'].add(payload['model'])
            if kind == 'token_count' and isinstance(payload.get('info'), dict):
                usage = payload['info'].get('total_token_usage') or {}
                if not isinstance(usage.get('total_tokens'), int):
                    continue
                previous = current['last_by_file'].get(path.name, 0)
                if usage['total_tokens'] < previous:
                    current['resets'] += 1
                current['last_by_file'][path.name] = usage['total_tokens']
                if usage['total_tokens'] >= current['usage'].get('total_tokens', 0):
                    current['usage'] = {key: usage.get(key, 0) for key in FIELDS}
                last = payload['info'].get('last_token_usage') or {}
                if isinstance(last.get('input_tokens'), int):
                    current['peaks'].append(last['input_tokens'])
            if kind in ('task_started', 'task_complete') and payload.get('turn_id'):
                turn = current['turns'].setdefault(payload['turn_id'], {})
                if kind == 'task_complete':
                    turn['duration_ms'] = payload.get('duration_ms')
            if kind in ('function_call', 'custom_tool_call'):
                call = payload.get('call_id') or payload.get('id') or (path.name, entry.get('timestamp'))
                if call in current['seen_calls']:
                    continue
                current['seen_calls'].add(call)
                current['tools'].add(call)
                args = str(payload.get('arguments', payload.get('input', '')))
                name = str(payload.get('name', ''))
                if any(word in name or re.search(r'\b' + word + r'\b', args) for word in DELEGATIONS):
                    current['delegations'].add(call)
                for command in VALIDATIONS:
                    if command in args:
                        current['validations'][command] += 1
            if kind in ('context_compacted', 'compacted') or entry.get('type') == 'compacted':
                current['compactions'].add(entry.get('timestamp'))
    return result


def report(data, titles):
    rows = []
    for sid, item in data.items():
        usage = item['usage']
        if not usage:
            continue
        durations = [turn['duration_ms'] for turn in item['turns'].values()
                     if isinstance(turn.get('duration_ms'), (int, float))]
        rows.append({'session': sid, 'title': titles.get(sid, ''), 'source': item['source'],
                     'parent_session': item['parent_session'], 'agent_role': item['agent_role'],
                     'start': item['start'], 'models': sorted(item['models']), 'files': len(item['files']),
                     'file_counters': item['last_by_file'],
                     **usage, 'uncached_input_tokens': usage['input_tokens'] - usage['cached_input_tokens'],
                     'turns': len(item['turns']), 'completed_timed_turns': len(durations),
                     'duration_ms': sum(durations) if durations else None,
                     'tool_calls': len(item['tools']), 'delegation_calls': len(item['delegations']),
                     'validation_call_markers': dict(item['validations']),
                     'compaction_markers': len(item['compactions']), 'counter_decreases': item['resets'],
                     'peak_last_input_tokens': max(item['peaks'], default=None)})
    rows.sort(key=lambda row: row['total_tokens'], reverse=True)
    totals = {key: sum(row[key] for row in rows) for key in (*FIELDS, 'uncached_input_tokens')}
    return {'sessions_observed': len(data), 'sessions_with_usage': len(rows),
            'observed_ids': sorted(data), 'totals': totals, 'sessions': rows}


def incremental(before, after, selected=()):
    if before.get('project') != after.get('project') or before.get('kind') != 'cumulative':
        raise ValueError('Snapshot anterior deve ser acumulado e pertencer ao mesmo projeto.')
    if len(before['sessions']) != before['sessions_with_usage']:
        raise ValueError('Snapshot anterior incompleto. Gere com --top 0.')
    previous = {row['session']: row for row in before['sessions']}
    seen = set(before['observed_ids'])
    boundary = timestamp(before['captured_at'])
    rows = []
    issues = []
    for row in after['sessions']:
        sid = row['session']
        if selected and sid not in selected:
            continue
        old = previous.get(sid)
        started = timestamp(row['start'])
        if old is None and (sid in seen or started is None or boundary is None or started <= boundary):
            issues.append({'session': sid, 'reason': 'no comparable starting counter'})
            continue
        old_files = old['file_counters'] if old else {}
        new_files = row['file_counters']
        if old and (row['counter_decreases'] > old['counter_decreases'] or
                    any(new_files.get(name, -1) < value for name, value in old_files.items()) or
                    any(value < old['total_tokens'] for name, value in new_files.items() if name not in old_files) or
                    any(row[key] < old[key] for key in FIELDS)):
            issues.append({'session': sid, 'reason': 'counter reset or log loss'})
            continue
        delta = {key: row[key] - (old[key] if old else 0) for key in FIELDS}
        result = {key: row[key] for key in ('session', 'title', 'source', 'parent_session', 'agent_role', 'models')}
        result.update(delta)
        result['uncached_input_tokens'] = delta['input_tokens'] - delta['cached_input_tokens']
        if result['uncached_input_tokens'] < 0 or delta['reasoning_output_tokens'] > delta['output_tokens']:
            issues.append({'session': sid, 'reason': 'inconsistent usage breakdown'})
            continue
        for key in ('turns', 'completed_timed_turns', 'tool_calls', 'delegation_calls', 'compaction_markers'):
            result[key] = row[key] - (old[key] if old else 0)
        duration = row['duration_ms']
        result['duration_ms'] = duration - (old['duration_ms'] or 0) if duration is not None and (old is None or old['duration_ms'] is not None) else None
        result['validation_call_markers'] = {key: value - (old['validation_call_markers'].get(key, 0) if old else 0)
                                             for key, value in row['validation_call_markers'].items()}
        if any(delta.values()) or any(result[key] for key in ('turns', 'tool_calls', 'completed_timed_turns')):
            rows.append(result)
    available = {row['session'] for row in after['sessions']}
    for sid in previous.keys() - available:
        if not selected or sid in selected:
            issues.append({'session': sid, 'reason': 'ending counter missing'})
    for sid in set(selected) - available - previous.keys():
        issues.append({'session': sid, 'reason': 'selected session has no counter'})
    rows.sort(key=lambda row: row['total_tokens'], reverse=True)
    return {'kind': 'incremental', 'project': after['project'], 'from': before['captured_at'],
            'captured_at': after['captured_at'], 'sessions_with_usage': len(rows),
            'totals': {key: sum(row[key] for row in rows) for key in (*FIELDS, 'uncached_input_tokens')},
            'issues': issues, 'sessions': rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', type=pathlib.Path, default=pathlib.Path.cwd())
    parser.add_argument('--codex-dir', type=pathlib.Path, default=pathlib.Path.home() / '.codex')
    parser.add_argument('--top', type=int, default=5, help='Number of sessions displayed; use 0 for all.')
    parser.add_argument('--titles', action='store_true', help='Include local chat titles; omit when sharing.')
    parser.add_argument('--since', type=pathlib.Path, help='Subtract an earlier complete cumulative snapshot.')
    parser.add_argument('--session', action='append', default=[], help='Limit incremental report to specified session IDs.')
    options = parser.parse_args()
    titles = {}
    if options.titles:
        index = options.codex_dir / 'session_index.jsonl'
        if index.is_file():
            for line in index.open(encoding='utf-8', errors='replace'):
                try:
                    entry = json.loads(line)
                    titles[entry['id']] = entry.get('thread_name', '')
                except (json.JSONDecodeError, KeyError):
                    continue
    result = report(aggregate(options.codex_dir / 'sessions', options.project.resolve()), titles)
    result.update(kind='cumulative', project=norm(options.project.resolve()),
                  captured_at=datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'))
    if options.since:
        try:
            before = json.loads(options.since.read_text(encoding='utf-8-sig'))
            result = incremental(before, result, options.session)
        except (OSError, ValueError, KeyError, TypeError) as error:
            parser.error(str(error))
    elif options.session:
        parser.error('--session requires --since')
    if options.top:
        result['sessions'] = result['sessions'][:options.top]
    snapshot = json.dumps(result, ensure_ascii=True, indent=2)
    print(snapshot)


if __name__ == '__main__':
    main()

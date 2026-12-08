"""Extract patron-conditional stat changes from a job outfit's own procs."""
import re

KEYS = {'STR': 'strength', 'PER': 'perception', 'INT': 'intelligence',
        'CON': 'constitution', 'WIL': 'willpower', 'SPD': 'speed', 'LCK': 'fortune'}
HEADER = re.compile(r'^(/[\w/]+)(?:\([^\n]*\))?[ \t]*$', re.M)
SWITCH = re.compile(r'^([ \t]*)switch[ \t]*\([ \t]*H\.patron\?\.type[ \t]*\)[ \t]*$')
BRANCH = re.compile(r'^([ \t]*)if[ \t]*\([ \t]*(/datum/patron/[\w/]+)[ \t]*\)')
CHANGE = re.compile(r'change_stat[ \t]*\([ \t]*STATKEY_([A-Z]+)[ \t]*,[ \t]*(-?\d+)[ \t]*\)')
SPECIAL_NAMES = {'old_god': 'Old God'}


def _indent(line):
    return len(line) - len(line.lstrip('\t '))


def _procs(text, outfit):
    """Yield the body of every proc declared on or below the outfit type."""
    headers = list(HEADER.finditer(text))
    for index, header in enumerate(headers):
        path = header[1]
        if path != outfit and not path.startswith(outfit + '/'):
            continue
        end = headers[index + 1].start() if index + 1 < len(headers) else len(text)
        yield text[header.end():end]


def _branches(body):
    """Yield (patron path, branch body) pairs from every patron switch."""
    lines = body.split('\n')
    index = 0
    while index < len(lines):
        match = SWITCH.match(lines[index])
        if not match:
            index += 1
            continue
        base, index = _indent(match[1]), index + 1
        branch, depth = None, None
        while index < len(lines):
            line = lines[index]
            index += 1
            if not line.strip():
                continue
            current = _indent(line)
            if current <= base:
                break
            opened = BRANCH.match(line)
            if opened and current == base + 1:
                if branch:
                    yield branch, '\n'.join(depth)
                branch, depth = opened[2], []
            elif branch:
                depth.append(line)
        if branch:
            yield branch, '\n'.join(depth)


def patron_choices(text, outfit, link):
    """Return selectable patron stat options for one job, in source order."""
    found = {}
    for body in _procs(text, outfit):
        for path, branch in _branches(body):
            entry = found.setdefault(path, {'id': path.rsplit('/', 1)[-1], 'stats': {}})
            for key, value in CHANGE.findall(branch):
                stat = KEYS.get(key)
                if stat:
                    entry['stats'][stat] = entry['stats'].get(stat, 0) + int(value)
    return [
        {'id': item['id'],
         'name': SPECIAL_NAMES.get(item['id'], item['id'].replace('_', ' ').title()),
         'stats': item['stats'],
         'source': link}
        for item in found.values() if item['stats']
    ]

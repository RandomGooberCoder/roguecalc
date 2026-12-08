import unittest
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from build_data import list_body, parse_stats, resolve, strip_comments
from patrons import patron_choices

def dm(*rows):
    """Join column-zero type headers and tab-indented DM body lines."""
    return chr(10).join(chr(9) * depth + text for depth, text in rows)




class ExtractionTests(unittest.TestCase):
    def test_multiline_comments_and_random_range(self):
        text = 'list(STAT_STRENGTH = 1, // tank\n STAT_WILLPOWER = -1, STAT_FORTUNE = list(-2, 2),)'
        self.assertEqual(parse_stats(list_body(strip_comments(text), 4)),
                         {'strength': 1, 'willpower': -1, 'fortune': [-2, 2]})

    def test_statkey_and_string_keys(self):
        self.assertEqual(parse_stats('STATKEY_STR = 3, "intelligence" = 2'),
                         {'strength': 3, 'intelligence': 2})

    def test_lists_replace_inherited_list(self):
        defs = {'/base': {'stats': {'strength': 2}},
                '/base/child': {}, '/other': {'parent_type': '/base', 'stats': {}}}
        self.assertEqual(resolve(defs, '/base/child', 'stats'), {'strength': 2})
        self.assertEqual(resolve(defs, '/other', 'stats'), {})

    def test_unsupported_expression_fails(self):
        with self.assertRaises(ValueError):
            parse_stats('STAT_STRENGTH = some_proc()')

    def test_inheritance_cycle_stops(self):
        self.assertIsNone(resolve({'/a': {'parent_type': '/b'}, '/b': {'parent_type': '/a'}}, '/a', 'stats'))

    def test_patron_switch_collects_stat_changes_only(self):
        text = dm(
            (0, '/datum/outfit/job/demo/choose_loadout(mob/living/carbon/human/H)'),
            (1, 'switch(H.patron?.type)'),
            (2, 'if(/datum/patron/inhumen/zizo)'),
            (3, 'H.equip_to_slot_or_del(new /obj/item/knife, SLOT_IN_BACKPACK, TRUE)'),
            (3, 'H.change_stat(STATKEY_INT, 1)'),
            (3, 'H.change_stat(STATKEY_WIL, 1)'),
            (2, 'if(/datum/patron/old_god)'),
            (3, 'if(H.mind)'),
            (4, 'H.change_stat(STATKEY_CON, 1)'),
            (3, 'H.change_stat(STATKEY_WIL, 2)'),
            (0, '/datum/outfit/job/other/choose_loadout(mob/living/carbon/human/H)'),
            (1, 'switch(H.patron?.type)'),
            (2, 'if(/datum/patron/inhumen/graggar)'),
            (3, 'H.change_stat(STATKEY_STR, 5)'),
        )
        self.assertEqual(patron_choices(text, '/datum/outfit/job/demo', 'link'), [
            {'id': 'zizo', 'name': 'Zizo', 'stats': {'intelligence': 1, 'willpower': 1}, 'source': 'link'},
            {'id': 'old_god', 'name': 'Old God', 'stats': {'constitution': 1, 'willpower': 2}, 'source': 'link'},
        ])

    def test_patron_without_stats_is_omitted(self):
        text = dm(
            (0, '/datum/outfit/job/demo'),
            (0, '/datum/outfit/job/demo/pre_equip(mob/living/carbon/human/H)'),
            (1, 'switch(H.patron?.type)'),
            (2, 'if(/datum/patron/divine/noc)'),
            (3, 'H.adjust_skillrank(/datum/skill/misc/reading, 3, TRUE)'),
        )
        self.assertEqual(patron_choices(text, '/datum/outfit/job/demo', 'link'), [])
if __name__ == '__main__':
    unittest.main()

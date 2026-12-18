import unittest
from importar_cifralize import ChartHTML, select_match, source_url


class ImportTests(unittest.TestCase):
    def test_preserves_positions_accents_and_line_breaks(self):
        parser = ChartHTML()
        parser.feed('<h1>Ignore</h1><div class="chords-display mt-3"><span class="chord-section">[Verso]</span>\n'
                    '  <span class="chord">Bb</span>     <span class="chord">F/A</span>\n'
                    'Cora&ccedil;&atilde;o &amp; paz<br>Fim<script>malicioso()</script></div><footer>Ignore</footer>')
        parser.close()
        self.assertEqual(parser.chart(), '[Verso]\n  Bb     F/A\nCoração & paz\nFim')
        self.assertEqual(parser.chords, 2)

    def test_does_not_import_login_pages_or_truncated_charts(self):
        for html in ['<p>Entre para continuar</p>', '<div class="chords-display"><span class="chord">G</span>',
                     '<div class="chords-display">Letra sem acordes</div>']:
            with self.subTest(html=html):
                parser = ChartHTML()
                parser.feed(html)
                with self.assertRaises(ValueError):
                    parser.chart()

    def test_matches_artist_and_deduplicates_same_address(self):
        wanted = {'titulo': 'Ensaio', 'artista': 'Equipe Um'}
        other = {'title': 'Ensaio', 'artist_name': 'Equipe Dois', 'url': '/equipe-dois/ensaio'}
        match = {'title': 'Ensaio', 'artist_name': 'Equipe Um', 'url': '/equipe-um/ensaio'}
        self.assertEqual(select_match(wanted, [other, match, match]), match)
        with self.assertRaises(ValueError):
            select_match(wanted, [other])

    def test_refuses_an_external_origin(self):
        for url in ['https://example.com/cifra', 'http://www.cifralize.com.br/a/b', '//example.com/a/b']:
            with self.assertRaises(ValueError):
                source_url(url)


if __name__ == '__main__':
    unittest.main()

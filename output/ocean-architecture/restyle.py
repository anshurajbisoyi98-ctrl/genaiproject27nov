from pathlib import Path
import re
import xml.etree.ElementTree as ET

SOURCE = Path('/Users/anshu/Downloads/systemArch.svg')
OUT = Path('/Users/anshu/Desktop/genai/output/ocean-architecture')
BLUE, ACCENT, CYAN, PALE = '#0035B2', '#0C6DFF', '#9EDEFF', '#EAF6F7'
GREEN, TEAL, NAVY, WHITE, ERROR = '#00AD84', '#0A6F68', '#173B67', '#FFFFFF', '#C47A73'
SVG = 'http://www.w3.org/2000/svg'
HTML = 'http://www.w3.org/1999/xhtml'
ET.register_namespace('', SVG)
ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
ET.register_namespace('html', HTML)
root = ET.parse(SOURCE).getroot()
model = ET.fromstring(root.get('content'))
graph = model.find('diagram/mxGraphModel')
graph.set('background', WHITE)
graph.set('shadow', '0')
cells = {c.get('id'): c for c in graph.find('root')}
prefix = 'sV_ZXQWLpdejqt5C561m-'

# Existing geometry and topology are retained, including the original nested cards.
fills = {
    2: (ACCENT, BLUE, WHITE),
    104: (PALE, BLUE, NAVY),
    105: (WHITE, ACCENT, NAVY),
    106: (PALE, ACCENT, NAVY),
    107: (PALE, ACCENT, NAVY),
    108: (CYAN, ACCENT, NAVY),
    14: (PALE, ACCENT, NAVY),
    20: (ACCENT, BLUE, WHITE),
    26: (WHITE, ERROR, NAVY),
    27: (BLUE, BLUE, WHITE),
    29: (PALE, ACCENT, NAVY),
    31: (GREEN, TEAL, NAVY),
    102: (PALE, TEAL, NAVY),
    103: (PALE, TEAL, NAVY),
    32: (TEAL, TEAL, WHITE),
    33: (PALE, TEAL, NAVY),
    36: (WHITE, ERROR, NAVY),
    42: (ACCENT, BLUE, WHITE),
    47: (ACCENT, BLUE, WHITE),
    51: (PALE, TEAL, TEAL),
    55: (PALE, ACCENT, NAVY),
    56: (CYAN, ACCENT, NAVY),
    57: (WHITE, ACCENT, NAVY),
    58: (WHITE, ACCENT, NAVY),
    59: (WHITE, ACCENT, NAVY),
    73: (PALE, ACCENT, BLUE),
    74: (WHITE, ACCENT, NAVY),
    75: (WHITE, ACCENT, NAVY),
    76: (CYAN, ACCENT, NAVY),
    77: (CYAN, ACCENT, NAVY),
    78: (CYAN, ACCENT, NAVY),
    79: (CYAN, ACCENT, NAVY),
    86: (NAVY, NAVY, WHITE),
    87: (WHITE, CYAN, NAVY),
    88: (WHITE, CYAN, NAVY),
    89: (WHITE, CYAN, NAVY),
    90: (PALE, CYAN, NAVY),
    91: (WHITE, CYAN, NAVY),
    92: (WHITE, CYAN, NAVY),
    93: (WHITE, ERROR, NAVY),
    95: (BLUE, BLUE, WHITE),
    98: (GREEN, TEAL, NAVY),
    100: (PALE, ACCENT, NAVY),
    64: (NAVY, NAVY, WHITE),
    70: (CYAN, ACCENT, NAVY),
    71: (CYAN, ACCENT, NAVY),
    72: (CYAN, ACCENT, NAVY),
}
label_colors = {110: WHITE, 121: WHITE, 127: WHITE, 133: WHITE,
                135: WHITE, 155: WHITE, 160: WHITE, 164: WHITE,
                144: BLUE, 145: BLUE, 148: BLUE, 158: BLUE,
                124: TEAL, 139: TEAL, 152: TEAL, 185: TEAL}
headings = {110, 127, 130, 135, 144, 145, 148, 158, 160, 162, 164}
font_sizes = {135: 24}

def parse_style(s):
    return dict(p.split('=', 1) if '=' in p else (p, '')
                for p in s.split(';') if p)

def encode_style(d):
    return ';'.join(k + ('=' + v if v != '' else '') for k, v in d.items()) + ';'

def css_update(css, **props):
    # Color expressions contain nested parentheses, but never a semicolon.
    parts = [p.strip() for p in css.split(';') if p.strip()]
    parts = [p for p in parts if p.split(':', 1)[0].strip() not in props]
    parts += [f'{k}: {v}' for k, v in props.items()]
    return '; '.join(parts) + ';'

palette_by_cell = {}
for ident, cell in cells.items():
    if not cell.get('style'):
        continue
    st = parse_style(cell.get('style'))
    st.pop('gradientColor', None)
    st.pop('gradientDirection', None)
    st['shadow'] = '0'
    st['fontFamily'] = 'Helvetica'
    st['fontColor'] = NAVY
    if 'labelBackgroundColor' in st:
        st['labelBackgroundColor'] = WHITE
    number = int(ident[len(prefix):]) if ident.startswith(prefix) else None
    if cell.get('edge') == '1':
        st['strokeColor'] = NAVY
        st['strokeWidth'] = '2' if st.get('dashed') == '1' else '3'
    elif number in fills:
        fill, border, text = fills[number]
        st.update(fillColor=fill, strokeColor=border, fontColor=text)
    elif 'text' in st or 'edgeLabel' in st:
        st['fontColor'] = label_colors.get(number, NAVY)
    if number in headings:
        st['fontStyle'] = '1'
    if number in font_sizes:
        st['fontSize'] = str(font_sizes[number])
    # Rich-text color overrides must match the outer label style.
    value = cell.get('value', '')
    value = re.sub(r'(?<![-\w])color\s*:\s*[^;"\']+;?',
                   'color: ' + st['fontColor'] + ';', value)
    if 'value' in cell.attrib:
        cell.set('value', value)
    cell.set('style', encode_style(st))
    palette_by_cell[ident] = st

def owned_nodes(node):
    for child in node:
        if child.get('data-cell-id'):
            continue
        yield child
        yield from owned_nodes(child)

# Restyle the exported vector artwork as well as the embedded editable model.
for group in root.iter():
    ident = group.get('data-cell-id')
    if ident not in palette_by_cell:
        continue
    st = palette_by_cell[ident]
    cell = cells[ident]
    edge = cell.get('edge') == '1'
    fg = st.get('fontColor', NAVY)
    number = int(ident[len(prefix):]) if ident.startswith(prefix) else None
    for node in owned_nodes(group):
        tag = node.tag.split('}')[-1]
        css = node.get('style', '')
        if node.tag.startswith('{' + HTML + '}'):
            node.set('style', css_update(css, color=fg))
            if number in headings and tag in ('div', 'span', 'b', 'font'):
                node.set('style', css_update(node.get('style'), **{'font-weight': 'bold'}))
            if number in font_sizes and re.search(r'font-size:\s*(?!0(?:px)?[;\s])\d', css):
                node.set('style', css_update(node.get('style'), **{'font-size': str(font_sizes[number]) + 'px'}))
        elif tag in ('text', 'tspan'):
            node.set('fill', fg)
            node.set('style', css_update(css, fill=fg))
            if number in headings:
                node.set('font-weight', 'bold')
            if number in font_sizes:
                node.set('font-size', str(font_sizes[number]))
        elif tag in ('rect', 'path', 'ellipse', 'circle', 'polygon', 'polyline', 'line'):
            fill = node.get('fill')
            stroke = node.get('stroke')
            updates = {}
            if fill and fill != 'none':
                new = NAVY if edge else st.get('fillColor', st.get('labelBackgroundColor', WHITE))
                node.set('fill', new)
                updates['fill'] = new
            if stroke and stroke != 'none':
                new = st.get('strokeColor', NAVY)
                node.set('stroke', new)
                updates['stroke'] = new
                if edge:
                    node.set('stroke-width', st['strokeWidth'])
            if updates:
                node.set('style', css_update(css, **updates))

# Fix dark-mode theme overrides and remove export-only effects, not diagram cells.
root.set('style', 'background: #FFFFFF; background-color: #FFFFFF; color-scheme: only light;')
for node in root.iter():
    node.attrib.pop('filter', None)
    if 'style' in node.attrib:
        node.set('style', re.sub(r'filter\s*:[^;]+;?', '', node.get('style')))
for defs in root.findall('{' + SVG + '}defs'):
    for child in list(defs):
        if child.tag.split('}')[-1] in ('linearGradient', 'radialGradient', 'filter'):
            defs.remove(child)
root.set('content', ET.tostring(model, encoding='unicode'))

# Native SVG text is portable in PowerPoint; HTML foreignObject labels are not.
# The original export already supplies complete SVG text/tspan equivalents.
for parent in list(root.iter()):
    for child in list(parent):
        if child.tag == '{' + SVG + '}switch':
            fallback = child.find('{' + SVG + '}text')
            at = list(parent).index(child)
            parent.remove(child)
            if fallback is not None:
                parent.insert(at, fallback)
# Separate multiline tspans into ordinary text nodes for slide-export renderers.
for parent in list(root.iter()):
    for node in list(parent):
        if node.tag == '{' + SVG + '}text' and len(node):
            at = list(parent).index(node)
            parent.remove(node)
            for line in node:
                text = ET.Element('{' + SVG + '}text', dict(node.attrib))
                text.attrib.update(line.attrib)
                text.text = ''.join(line.itertext())
                parent.insert(at, text)
                at += 1
background = ET.Element('{' + SVG + '}rect', {
    'x': '0', 'y': '0', 'width': root.get('width'),
    'height': root.get('height'), 'fill': WHITE,
})
root.insert(0, background)

# Check topology and all coordinates against the original model before saving.
original = ET.fromstring(ET.parse(SOURCE).getroot().get('content'))
original_cells = {c.get('id'): c for c in original.find('diagram/mxGraphModel/root')}
assert set(cells) == set(original_cells)
for ident, c in cells.items():
    before = original_cells[ident]
    for k in ('source', 'target', 'parent', 'vertex', 'edge'):
        assert c.get(k) == before.get(k), (ident, k)
    for a, b in zip(list(c), list(before)):
        assert ET.tostring(a) == ET.tostring(b), ident

OUT.mkdir(exist_ok=True, parents=True)
ET.ElementTree(model).write(OUT / 'Ocean-Explorer-architecture.drawio', encoding='utf-8', xml_declaration=True)
ET.ElementTree(root).write(OUT / 'Ocean-Explorer-architecture.svg', encoding='utf-8', xml_declaration=True)
# A smaller viewport avoids clipping by macOS Quick Look's SVG thumbnailer.
root.set('width', '3302')
root.set('height', '3302')
root.set('viewBox', '0 0 3302 3302')
background.set('height', '3302')
ET.ElementTree(root).write(OUT / 'preview.svg', encoding='utf-8', xml_declaration=True)
print(f'Wrote SVG and editable draw.io: {len(cells)} cells, unchanged geometry and connections.')

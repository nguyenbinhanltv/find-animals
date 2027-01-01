"""One palette for the whole farm. sRGB hex; every script imports from here."""
HEX = dict(
    barn_red="#A8402F", barn_dark="#7E2C25", roof_red="#B5493A", roof_shade="#8A3530",
    cream="#F0E2C2", trim="#E7D3AC",
    wood="#B9834C", wood_light="#D2A169", wood_dark="#7C5634", wood_grey="#9A8468",
    turquoise="#43A59C", turquoise_dark="#2F7C78", turquoise_light="#79C4B6",
    cart_yellow="#E8B13A", cart_shade="#B97F26",
    hay="#DDB55A", hay_light="#EFD07F", hay_dark="#B38A3D",
    grass="#8C9556", grass_light="#A9AB66", grass_dark="#66733F", leaf="#74834A", leaf_light="#98A25B", leaf_dark="#516238",
    dirt="#C79D6C", mud="#6E4B34", stone="#A79C8A", stone_dark="#7B7265", metal="#8D9492", metal_dark="#565C5C",
    ink="#2B211B", white="#F6EEDD", orange="#DE8A35", orange_dark="#B9662A", pink="#E3A294", pink_dark="#C07A6F",
    comb="#C4392C", horn="#CDBB98", hoof="#4A3A30", pumpkin="#D9772E", sunflower="#EDB735",
    denim="#4F6E86", denim_dark="#39536A", plaid="#B6493B", skin="#DDA27C", skin_dark="#BE7F5E", straw="#E0BC68",
)

def rgb(name):
    """Linear RGB tuple for a palette name or #hex."""
    h = HEX.get(name, name).lstrip("#")
    def lin(c):
        c = c / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16)) for i in (0, 2, 4))

from nextsong.artists import apple_numbers, area_country


def test_country_from_artist_area_or_place_of_birth():
    assert area_country({"country": "IN"}) == "IN"
    assert area_country({"area": {"iso-3166-2-codes": ["IN-MH"]}}) == "IN"
    assert area_country({"area": {"name": "x"}, "begin-area": {"iso-3166-1-codes": ["PK"]}}) == "PK"
    assert area_country({"area": None}) is None


def test_apple_numbers_from_links():
    links = [
        "https://music.apple.com/in/artist/arijit-singh/330881482",
        "https://itunes.apple.com/us/artist/id330881482",
        "https://music.apple.com/us/artist/5468295",
        "https://music.apple.com/in/album/aashiqui-2/1",
        "https://open.spotify.com/artist/4YRxDV8wJFPHPTeXepOstw",
    ]
    assert apple_numbers({"relations": [{"url": {"resource": x}} for x in links]}) == [5468295, 330881482]
    assert apple_numbers({}) == []

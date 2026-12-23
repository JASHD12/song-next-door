from nextsong.report import differences


def test_small_rounding_differences_pass_and_real_ones_do_not():
    old = {"data": {"songs": 5}, "main": {"engine": {"right": 14.9}}}
    assert differences(old, {"data": {"songs": 5}, "main": {"engine": {"right": 15.1}}}) == []
    assert differences(old, {"data": {"songs": 6}, "main": {"engine": {"right": 15.3}}}) == ["/data/songs 5 -> 6", "/main/engine/right 14.9 -> 15.3"]
    assert differences(old, {"data": {"songs": 5}}) != []

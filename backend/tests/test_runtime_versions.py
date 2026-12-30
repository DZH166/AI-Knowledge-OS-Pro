from scripts.check_runtime_versions import configured_versions


def test_runtime_baseline_files_are_present_and_well_formed() -> None:
    assert configured_versions() == ("3.12", "20")

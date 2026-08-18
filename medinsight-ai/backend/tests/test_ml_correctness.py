import os
import json
import pytest
import numpy as np
from app.ml.model_loader import get_model, reset_model_cache, ARTIFACTS_DIR
from app.ml.feature_schema import build_model_feature_dict
import app.ml.feature_schema as feature_schema_mod


def test_top_specialties_loaded_from_metadata():
    """
    Bug 1 Unit Test:
    Asserts feature_schema/model_loader loads top_specialties from metadata.json
    and matches it exactly, with no hardcoded fallback list in the serving path.
    """
    # 1. Assert no hardcoded TOP_SPECIALTIES constant exists in feature_schema
    assert not hasattr(feature_schema_mod, "TOP_SPECIALTIES"), (
        "feature_schema.py must NOT contain a hardcoded TOP_SPECIALTIES constant! "
        "Top specialties must be loaded from metadata.json."
    )

    # 2. Assert metadata.json contains top_specialties and includes '?'
    meta_path = os.path.join(ARTIFACTS_DIR, "metadata.json")
    assert os.path.exists(meta_path), f"metadata.json missing at {meta_path}"
    
    with open(meta_path, "r") as f:
        meta = json.load(f)

    assert "top_specialties" in meta, "metadata.json must contain 'top_specialties'"
    meta_top_specialties = meta["top_specialties"]
    assert isinstance(meta_top_specialties, list)
    assert len(meta_top_specialties) == 10
    assert "?" in meta_top_specialties, "Real training distribution top-10 must include '?'"

    # 3. Assert model_loader loads the exact list from metadata
    reset_model_cache()
    model = get_model()
    assert model.top_specialties == meta_top_specialties

    # 4. Assert an encounter with medical_specialty='?' maps to '?' (not 'Other/Missing')
    enc_question_mark = {
        "encounter_id": "TEST-1",
        "medical_specialty": "?",
        "primary_diagnosis": "250.00"
    }
    feat_dict = build_model_feature_dict(enc_question_mark, top_specialties=model.top_specialties)
    assert feat_dict["medical_specialty_grp"] == "?", (
        f"Expected medical_specialty_grp to be '?' for missing specialty, got {feat_dict['medical_specialty_grp']}"
    )

    # 5. Assert known top specialty maps correctly
    enc_im = {
        "encounter_id": "TEST-2",
        "medical_specialty": "InternalMedicine",
        "primary_diagnosis": "250.00"
    }
    feat_dict_im = build_model_feature_dict(enc_im, top_specialties=model.top_specialties)
    assert feat_dict_im["medical_specialty_grp"] == "InternalMedicine"

    # 6. Assert unobserved specialty falls back to 'Other/Missing'
    enc_unknown = {
        "encounter_id": "TEST-3",
        "medical_specialty": "SubmarineSurgery",
        "primary_diagnosis": "250.00"
    }
    feat_dict_unknown = build_model_feature_dict(enc_unknown, top_specialties=model.top_specialties)
    assert feat_dict_unknown["medical_specialty_grp"] == "Other/Missing"


def test_four_risk_tiers_reachable():
    """
    Bug 2 Unit Test:
    Asserts all four risk tiers (Low, Moderate, High, Critical) are reachable
    and strictly ordered from validation distribution cutoffs.
    """
    reset_model_cache()
    model = get_model()

    assert "risk_thresholds" in model.metadata or hasattr(model, "risk_thresholds")
    thresholds = model.risk_thresholds
    
    mod_cut = thresholds.get("moderate")
    high_cut = thresholds.get("high")
    crit_cut = thresholds.get("critical")

    assert mod_cut is not None and high_cut is not None and crit_cut is not None
    assert 0.0 < mod_cut < high_cut < crit_cut < 1.0, (
        f"Thresholds must be strictly increasing: moderate={mod_cut}, high={high_cut}, critical={crit_cut}"
    )

    test_probabilities = [
        0.05,                         # Below moderate -> Low
        (mod_cut + high_cut) / 2.0,   # Between moderate & high -> Moderate
        (high_cut + crit_cut) / 2.0,  # Between high & critical -> High
        0.95                          # Above critical -> Critical
    ]

    tier_labels = set()
    for prob in test_probabilities:
        level = model.get_risk_level(prob)
        tier_labels.add(level)

    expected_tiers = {"Low", "Moderate", "High", "Critical"}
    assert tier_labels == expected_tiers, (
        f"All 4 risk tiers must be reachable! Got {tier_labels}, expected {expected_tiers}"
    )

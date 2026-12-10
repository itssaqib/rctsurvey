"""ADMIN-only study panels (team request, 11 Dec 2026): participants by video, and baseline balance across the
30 videos (messenger gender 2 x messenger type 5 x framing 3).

Each person counts once, under the video of their first consented main-survey response that reached a video
page (the arm the analysis uses); their characteristics come from that response (asked before the video).
Four samples, as in the progress panel: saw a video; finished the main survey; 2-week done; 4-week done.

Balance of a characteristic: each video's mean minus the mean of the other 29 videos, in standard deviations
of the sample. p-values by randomization inference: the videos are re-assigned at random B times (the number
of people per video kept) and each statistic is compared with its re-assigned values:
  one video, one characteristic     |difference / its standard error|               (the dots)
  one characteristic, all videos    share of its variance between videos (eta^2)    (joint test per row)
  one video, all characteristics    sum of its squared t                            (per video)
  everything at once                sum of eta^2 over the characteristics           (overall)
Only aggregates leave this module (means and counts per video), never a person's answers."""
import re
import time
import warnings

import numpy as np
import pandas as pd

B = 2000                 # random re-assignments of the videos
SEED = 20261211          # fixed: the same data give the same p-values on every run
TYPE = {"sunni": "Sunni scholar", "shia": "Shia scholar", "non_sect": "Non-sect scholar", "professor": "Professor",
        "citizen": "Citizen"}
FRAME = {"religious": "Religious", "scientific": "Scientific", "placebo": "Placebo"}
STAGES = [("saw", "Saw a video"), ("main", "Finished main survey"), ("fu2", "2-week done"), ("fu4", "4-week done")]
IN_STAGE = {"saw": lambda p: True, "main": lambda p: p.get("compliance") == "full",
            "fu2": lambda p: p.get("fu2_status") == "done", "fu4": lambda p: p.get("fu4_status") == "done"}

G1, G2, G3 = "Background", "Religion and media", "Before the video: attitudes and contact"
ROWS = [                 # key, label, group, kind ("share" = 0/1, shown in %)
    ("female", "Female", G1, "share"),
    ("age", "Age (years)", G1, "mean"),
    ("shia", "Shia", G1, "share"),
    ("nonsect", "Non-sect", G1, "share"),
    ("edu", "Years of education", G1, "mean"),
    ("employed", "Employed", G1, "share"),
    ("business", "Own business or employer", G1, "share"),
    ("income", "Household income (log)", G1, "mean"),
    ("punjab", "Punjab", G1, "share"),
    ("sindh", "Sindh", G1, "share"),
    ("kp", "Khyber Pakhtunkhwa", G1, "share"),
    ("urdu", "Took the survey in Urdu", G1, "share"),
    ("sect_imp", "Sect importance (1-5)", G2, "mean"),
    ("madrassa", "Madrassa education", G2, "share"),
    ("mosque", "Goes to the mosque daily", G2, "share"),
    ("prayer", "Prays daily", G2, "share"),
    ("social", "Social media use (1-5)", G2, "mean"),
    ("follow_opp", "Follows the other sect on social media", G2, "share"),
    ("watch_opp", "Time on other-sect content (1-5)", G2, "mean"),
    ("gentrust", "Most people can be trusted", G3, "share"),
    ("accept", "Acceptance of the other sect (index)", G3, "mean"),
    ("norms", "Perceived norms (index)", G3, "mean"),
    ("empathy", "Empathy (index)", G3, "mean"),
    ("buy", "Bought from / hired the other sect (asinh)", G3, "mean"),
    ("sell", "Sold to the other sect (asinh)", G3, "mean"),
    ("partner", "Partnered with the other sect (asinh)", G3, "mean"),
    ("network", "Other-sect contacts (index)", G3, "mean"),
    ("games", "Games with the other sect (index; if shown)", G3, "mean"),
]
EDU = [("uneducated", 0), ("primary", 5), ("middle", 8), ("matric", 10), ("intermediate", 12), ("bachelor", 14),
       ("master", 16), ("phd", 19)]
TIME = [("less", 1), ("30", 2), ("1-2", 3), ("2-3", 4), ("more", 5)]      # time watching: the options in order
DAILY = ("Several times a day", "Once a day")


# ------------------------------------------------------------ characteristics
def txt(s):
    """answers as stripped text; missing when not answered (the exports may hold Arrow-backed strings, so the
    functions below treat anything that is not a str as missing)"""
    return s.astype(object).map(lambda v: None if pd.isna(v) or str(v).strip() == "" else str(v).strip())


def num(s):
    return pd.to_numeric(s, errors="coerce")


def col(df, c):
    return df[c] if c in df.columns else pd.Series(None, index=df.index, dtype=object)


def share(s, *yes):
    """1 if the answer is one of yes, 0 if another answer, NaN if not answered"""
    t = txt(s)
    return t.isin(yes).astype(float).where(t.notna())


def lookup(s, table):
    """ordered answer options -> a number, by how the answer starts"""
    t = txt(s).str.lower()
    out = pd.Series(np.nan, index=s.index)
    for k, v in table:
        out[t.str.startswith(k, na=False) & out.isna()] = v
    return out


def first_digit(s):
    return num(txt(s).str.extract(r"^(\d)", expand=False))


def income(s):
    """monthly household income bracket -> log(1 + midpoint in thousand PKR)"""
    def mid(v):
        g = [float(x) for x in re.findall(r"\d+", v)] if isinstance(v, str) else []
        if not g:
            return np.nan
        if len(g) == 1:
            return g[0]
        a, b = g[0], g[1]
        if a >= 10000 and b > 10 * a:          # '50000-1000000' is the 500,000-1,000,000 option (a zero missing)
            a = b / 2
        return (a + b) / 2
    return np.log1p(txt(s).map(mid).astype(float) / 1000)


def bdm(v):
    """discount (%) needed to buy from the other-sect seller; 'would not buy at any discount' = 110"""
    if not isinstance(v, str) or not v:
        return np.nan
    if v.startswith("0%"):
        return 0.0
    g = re.search(r"(\d+)% discount", v)
    return float(g[1]) if g else (110.0 if "not buy" in v else np.nan)


def z(x):
    x = num(x)
    sd = x.std()
    return (x - x.mean()) / sd if sd and sd > 0 else x * np.nan


def zform(df, item):
    """the two wordings (A/B) of one baseline item, each person answered one: z-scored within the wording"""
    return z(col(df, f"b_{item}_A")).fillna(z(col(df, f"b_{item}_B")))


def index(*parts):
    """mean of the z-scored parts (signs included); NaN when none was answered"""
    return pd.concat(parts, axis=1).mean(axis=1)


def characteristics(df):
    """the ROWS for each response (NaN = not asked or not answered); z-scores are within df"""
    c = lambda k: col(df, k)
    sd_a = pd.concat([num(c(f"b_socdist_A_{k}")) for k in range(1, 6)], axis=1).mean(axis=1)
    sd_b = pd.concat([num(c(f"b_socdist_B_{k}")) for k in range(1, 6)], axis=1).mean(axis=1)
    vendor = txt(c("b_vendor")).map({"No difference": 1.0, "Opposite sect shop": 1.0, "Own sect shop": 0.0})
    out = pd.DataFrame({
        "female": share(c("gender"), "Female"),
        "age": num(c("age")).where(lambda a: a.between(10, 100)),
        "shia": share(c("sect"), "Shia"),
        "nonsect": share(c("sect"), "Non-sect"),
        "edu": lookup(c("education"), EDU),
        "employed": share(c("employed"), "Yes"),
        "business": share(c("emp_type"), "Own business", "Employer / owner"),
        "income": income(c("hh_income")),
        "punjab": share(c("province"), "Punjab"),
        "sindh": share(c("province"), "Sindh"),
        "kp": share(c("province"), "Khyber Pakhtunkhwa"),
        "urdu": share(c("UserLanguage"), "UR"),
        "sect_imp": first_digit(c("sect_importance")),
        "madrassa": share(c("madrassa"), "Yes"),
        "mosque": share(c("mosque"), *DAILY),
        "prayer": share(c("prayer"), *DAILY),
        "social": first_digit(c("sm_use")),
        "follow_opp": share(c("follow_opp"), "Yes"),
        "watch_opp": lookup(c("watch_opp"), TIME),
        "gentrust": share(c("b_gentrust"), "Most people can be trusted."),
        "accept": index(zform(df, "accept"), z(sd_a).fillna(z(sd_b)), zform(df, "marry"), zform(df, "grouptrust")),
        "norms": index(z(c("b_secondorder")), z(c("b_norm"))),
        "empathy": index(z(c("b_perspective")), -zform(df, "anxiety")),
        "buy": np.arcsinh(num(c("b_buy"))),
        "sell": np.arcsinh(num(c("b_sell"))),
        "partner": np.arcsinh(num(c("b_partner"))),
        "network": index(*(z(np.arcsinh(num(c(k)))) for k in ("b_opp_sect_bsns", "b_opp_sect_rltn", "b_opp_sect_frnd")),
                         z(c("b_opp_sect_cont_2"))),
        "games": index(z(c("b_trust_opp")), z(c("b_dictator_opp")), z(vendor), -z(txt(c("b_bdm")).map(bdm)),
                       z(c("b_pgg"))).where(num(c("b_trust_opp")).notna()),
    }, index=df.index)
    return out[[k for k, *_ in ROWS]].astype(float)


# ------------------------------------------------------------ who saw which video
def arm_label(block):
    """'male_non_sect_religious' -> ('Male', 'Non-sect scholar', 'Religious')"""
    g, rest = block.split("_", 1)
    typ, fr = rest.rsplit("_", 1)
    return g.capitalize(), TYPE.get(typ, typ), FRAME.get(fr, fr.capitalize())


def first_videos(main, timers, n_videos, owner):
    """one row per person: the main-survey row of their first consented response with a video (k = its video)"""
    kof = np.array([int(str(t).rsplit(".", 1)[1]) if "." in str(t) else 0 for t in timers])
    T = main[timers]
    filled = (T.notna() & (T.astype(str).apply(lambda s: s.str.strip()) != "")).values
    nv = filled.sum(axis=1)
    k = np.where(nv == 1, kof[filled.argmax(axis=1)], -1)
    rid = main["ResponseId"].astype(str)
    who = rid.map(owner.get)
    ok = (nv == 1) & (k < n_videos) & (txt(col(main, "consent")) == "Yes").values & who.notna().values
    d = pd.DataFrame({"k": k, "fs": rid.str.startswith("FS_"), "p": who,
                      "start": pd.to_datetime(main["StartDate"], errors="coerce", format="mixed")})[ok]
    d["pid"] = d["p"].map(lambda p: p["pid"])
    # earliest start first; an in-progress copy (FS_) of a session that closed since sorts after its recorded copy
    return d.sort_values(["start", "fs"], kind="stable").drop_duplicates("pid", keep="first")


# ------------------------------------------------------------ randomization inference
def test(X, arm, A, B, rng):
    N, K = X.shape
    M = ~np.isnan(X)
    Mf = M.astype(float)
    X0 = np.where(M, X, 0.0)
    Nv, Tv = Mf.sum(0), X0.sum(0)
    with np.errstate(divide="ignore", invalid="ignore"):
        mu = Tv / Nv
        sst = (((X0 - mu) * Mf) ** 2).sum(0)
        sd = np.sqrt(sst / (Nv - 1))
    sd[~(sd > 0)] = np.nan
    G = np.zeros((N, A))
    G[np.arange(N), arm] = 1.0

    def calc(Gm):
        S, C = Gm.T @ X0, Gm.T @ Mf                        # per video: sum and number of answers
        with np.errstate(divide="ignore", invalid="ignore"):
            m = S / C
            d = (m - (Tv - S) / (Nv - C)) / sd            # minus the other videos, in SD
            t = d / np.sqrt(1 / C + 1 / (Nv - C))
            eta = (np.where(C > 0, S ** 2 / C, 0.0).sum(0) - Tv ** 2 / Nv) / sst
        return m, C, d, t, eta, np.nansum(t ** 2, axis=1), np.nansum(eta)

    m, C, d, t, eta, Ag, W = calc(G)
    at = np.abs(t)
    ge_t, ge_eta, ge_A, ge_W = np.zeros_like(t), np.zeros(K), np.zeros(A), 0
    dp = np.empty((B, A, K))
    tol = lambda x: x - 1e-9 * (1 + np.abs(x))             # ties count as at least as extreme
    with np.errstate(invalid="ignore"):
        for b in range(B):
            _, _, db, tb, etab, Agb, Wb = calc(G[rng.permutation(N)])
            ge_t += np.abs(tb) >= tol(at)
            ge_eta += etab >= tol(eta)
            ge_A += Agb >= tol(Ag)
            ge_W += Wb >= tol(W)
            dp[b] = db
    p = lambda ge, obs: np.where(np.isnan(obs), np.nan, (ge + 1) / (B + 1))
    with warnings.catch_warnings():                         # a characteristic nobody answered: no band
        warnings.simplefilter("ignore", RuntimeWarning)
        lo, hi = np.nanpercentile(dp.reshape(B * A, K), [2.5, 97.5], axis=0)
    return dict(mu=mu, sd=sd, Nv=Nv, m=m, C=C, d=d, p=p(ge_t, t), lo=lo, hi=hi, p_joint=p(ge_eta, eta),
                arm_p=p(ge_A, np.where(np.isnan(t).all(axis=1), np.nan, Ag)), p_all=(ge_W + 1) / (B + 1),
                arm_n=np.bincount(arm, minlength=A))


def r(x, k=3):
    return None if x is None or not np.isfinite(x) else round(float(x), k)


def panels(main, timers, blocks, owner, B=B, seed=SEED):
    """main: every main-survey response (update.py's cat["main"]); timers: the video pages' timer columns, in
    the order of blocks (the 30 video blocks); owner: ResponseId -> that person's record in the people list.
    Returns {"videos": [...], "balance": {...}, "summary": [...]} for the ADMIN file."""
    t0 = time.time()
    main = main.reset_index(drop=True)
    first = first_videos(main, timers, len(blocks), owner)
    X = characteristics(main.loc[first.index])
    arm, person = first["k"].values.astype(int), list(first["p"])
    sect = txt(col(main, "sect")).loc[first.index].values
    videos = []
    for j, b in enumerate(blocks):
        g, typ, fr = arm_label(b)
        mine = [p for p, a in zip(person, arm) if a == j]
        videos.append(dict(block=b, gender=g, type=typ, frame=fr, **{s: sum(map(IN_STAGE[s], mine)) for s, _ in STAGES},
                           sunni=int((sect[arm == j] == "Sunni").sum()), shia=int((sect[arm == j] == "Shia").sum()),
                           nonsect=int((sect[arm == j] == "Non-sect").sum())))
    stages, summary = [], []
    for n_st, (s, label) in enumerate(STAGES):
        keep = np.array([IN_STAGE[s](p) for p in person], dtype=bool)
        if keep.sum() < 2 * len(blocks):
            continue
        res = test(X.values[keep], arm[keep], len(blocks), B, np.random.default_rng([seed, n_st]))
        rows = [dict(mean=r(res["mu"][v]), sd=r(res["sd"][v]), n=int(res["Nv"][v]), lo=r(res["lo"][v]),
                     hi=r(res["hi"][v]), p_joint=r(res["p_joint"][v], 4),
                     d=[r(x) for x in res["d"][:, v]], p=[r(x, 4) for x in res["p"][:, v]],
                     m=[r(x, 4) for x in res["m"][:, v]], c=[int(x) for x in res["C"][:, v]])
                for v in range(len(ROWS))]
        ps = res["p"][~np.isnan(res["p"])]
        st = dict(key=s, label=label, n=int(keep.sum()), arm_n=[int(x) for x in res["arm_n"]], rows=rows,
                  arm_p=[r(x, 4) for x in res["arm_p"]], p_all=r(res["p_all"], 4),
                  n_sig=int((ps < 0.05).sum()), n_tests=int(ps.size))
        stages.append(st)
        bad = sum(1 for x in rows if x["p_joint"] is not None and x["p_joint"] < 0.05)
        summary.append(f"{label}: {st['n']} people, {min(st['arm_n'])}-{max(st['arm_n'])} per video; joint p < 0.05 "
                       f"for {bad} of {len(rows)} characteristics; {st['n_sig']} of {st['n_tests']} video differences "
                       f"p < 0.05; overall p = " + ("n/a" if st["p_all"] is None else f"{st['p_all']:.2f}"))
    summary.append(f"({B} re-assignments, {time.time() - t0:.0f} s)")
    return {"videos": videos,
            "balance": {"rows": [dict(key=k, label=l, group=g, kind=kd) for k, l, g, kd in ROWS], "stages": stages,
                        "B": B},
            "summary": summary}

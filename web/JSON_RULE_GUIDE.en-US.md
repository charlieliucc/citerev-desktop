# CiteRev JSON Rules Guide

Create checks you can import for your institution or journal. CiteRev applies them to citation and reference text it has recognized. A JSON rule set cannot install code, change the parser, or express every requirement of a citation style.

## Choose a rule set type

**APA-based rule set:** set `baseStyle` to `"apa7"`. This adjusts existing APA parameters while keeping the other APA checks. Changing a few parameters does not provide full support for another citation style.

**Standalone rule set:** set `ruleType` to `"independent"`, provide `config` and `rules`, and omit `baseStyle`. These checks use regular expressions on text the existing parser has recognized. Standalone rule sets do not inherit APA formatting checks.

Basic citation-to-reference matching runs separately from formatting checks. Importing a rule set makes it active; your check mode and individual check selections determine which checks run.

## File requirements

The file must be a JSON object no larger than 256 KB. Allowed top-level fields:

| Field | Requirement |
| --- | --- |
| `schemaVersion` | Required; exactly `1` |
| `id` | Required; 1–64 letters, digits, periods, underscores, or hyphens; starts with a letter or digit |
| `name` | Required; nonempty string, up to 120 characters |
| `version` | Optional string, up to 2,000 characters |
| `description` | Optional string, up to 2,000 characters; explain scope and limitations |
| `baseStyle` | `"apa7"` for an APA-based rule set |
| `ruleType` | `"independent"` for a standalone rule set |
| `config` | Configuration object; required for standalone rule sets |
| `rules` | Check groups; required for standalone rule sets and not allowed for APA-based rule sets |

`apa7` is reserved for the built-in rules. Avoid IDs that differ only in capitalization. Importing a rule set with an existing ID replaces and enables that rule set after confirmation. Export a copy first if you need to keep the old rules. Unknown fields and the properties `__proto__`, `prototype`, and `constructor` are rejected.

## Configuration

Unspecified values inherit engine defaults. Arrays replace their defaults rather than extending them.

| Field | Default | Behavior |
| --- | --- | --- |
| `headingKeywords` | Common headings such as `references`, `reference list`, `bibliography`, `works cited`, and the Chinese reference heading | Additional complete reference headings for custom rules; literal strings, not patterns |
| `nonRefMarkers` | Revision, feedback, response, and related headings | Complete headings that can end the reference section; not arbitrary substrings |
| `ignoreLeadingArticles` | `["a", "an", "the"]` | Leading words ignored by the existing surname sort key; not title sorting. Do not blindly add surname particles such as `de` or `van` |
| `referenceOrder` | `"author-year"` | `"author-year"`, `"year-author"`, or `"appearance"` |
| `referenceTypeLabel` | The built-in reference label | Display label for independent reference checks; does not classify reference types |
| `etAlThreshold` | `3` | Integer 2–50; adjusts the existing APA abbreviation check |
| `narrativeUsesAnd` | `true` | Existing APA narrative conjunction check |
| `useAmpersandForLastTwo` | `true` | Existing APA reference author conjunction check |
| `noEtAlInRefList` | `true` | Existing APA reference author abbreviation check |
| `doiUrlPrefix` | `"https://doi.org/"` | Existing APA DOI prefix check |
| `pageNotation` | `"pp."` | Existing APA chapter page prefix check |

APA-specific parameters do not automatically create equivalent checks in standalone rule sets. Define those checks in `rules`.

String arrays allow up to 50 nonempty strings of up to 120 characters each. Short string fields allow 1–120 characters. `doiUrlPrefix` must be an HTTPS host prefix ending in `/`, with no extra path. Empty arrays remove the corresponding defaults.

For standalone rules, `author-year` and `year-author` use the existing parsed author/year keys. APA-based rules inherit the structured APA author-year comparison: confirmed names and author sequences, dates, and titles when adequate evidence is available. Same-author, same-year groups are checked for year suffixes and consistency with in-text citations. Uncertain author, date, or title evidence remains a low-confidence review item. Confirmed no-author entries and ordinary integer titles support sorting; ambiguous author types and complex numbers still need review. `appearance` retains entry order; it does not validate numbering against first citation order. These settings do not implement a complete Chicago or other style sorter.

Built-in checks with an explicit Manual mapping carry a separate APA section reference. Standalone rules do not automatically inherit APA section references. See the [APA 7 rule audit](APA7_RULE_AUDIT.md) for the current boundaries and planned refinements (Chinese).

## Standalone check groups

`rules` allows `reference`, `inTextStructural`, and `inTextStyle` arrays. Omitted groups act as empty arrays. There may be up to 120 checks in total, with unique IDs across groups.

- `reference`: checks each recognized reference entry.
- `inTextStructural`: checks each recognized in-text citation as a structural issue.
- `inTextStyle`: checks each recognized in-text citation as a style issue.

Each check supports only these fields:

| Field | Requirement |
| --- | --- |
| `id` | Required; unique, 1–64 letters, digits, periods, underscores, or hyphens; starts with a letter or digit |
| `pattern` | Required; regular expression source, 1–2,000 characters, without `/…/` delimiters |
| `flags` | Optional; any nonrepeated combination of `i`, `m`, `s`, `u`; defaults to `i` |
| `condition` | Required; `"mustMatch"` or `"mustNotMatch"` |
| `severity` | Optional; `"bad"` or `"warn"`; defaults to `"warn"` |
| `label` | Optional display label, up to 2,000 characters |
| `message` | Optional explanation, up to 2,000 characters |
| `color` | Optional; `"style"` or `"mismatch"` for in-text checks |

`mustMatch` reports a nonmatch. `mustNotMatch` reports a match. A check requiring a DOI will flag every entry without one, including legitimate works with no DOI. It cannot establish that every work should have a DOI or verify a DOI's existence.

Escape backslashes for JSON: use `"\\bdoi\\s*:"` for the regex `\bdoi\s*:`. Do not use JavaScript functions, lookups, or executable expressions. Checks run in a Worker with a time limit; simplify patterns that time out and avoid nested ambiguous repetition.

## APA-based example

```json
{
  "schemaVersion": 1,
  "id": "example-apa",
  "name": "APA-based Rules Example",
  "version": "1.0.0",
  "description": "Adjusts the existing author abbreviation threshold; other APA checks remain enabled.",
  "baseStyle": "apa7",
  "config": { "etAlThreshold": 4 }
}
```

## Standalone example

This rule set flags only the `doi:` prefix. It does not require a DOI or verify the source.

```json
{
  "schemaVersion": 1,
  "id": "example-independent",
  "name": "DOI Prefix Check",
  "version": "1.0.0",
  "description": "Flags doi: prefixes only; this is not a complete citation style.",
  "ruleType": "independent",
  "config": { "referenceOrder": "appearance" },
  "rules": {
    "reference": [{
      "id": "doi-prefix",
      "pattern": "\\bdoi\\s*:",
      "flags": "i",
      "condition": "mustNotMatch",
      "severity": "warn",
      "label": "DOI",
      "message": "Check whether the submission style requires a DOI link instead of the doi: prefix."
    }],
    "inTextStructural": [],
    "inTextStyle": []
  }
}
```

Expected outcomes:

| Text | Outcome |
| --- | --- |
| `doi:10.1234/example` | Reports the prefix |
| `https://doi.org/10.1234/example` | No prefix issue |
| A book reference without a DOI | No prefix issue |

## Validate and test

1. Save valid UTF-8 JSON and import it in Settings. Fix schema or regular expression errors before proceeding.
2. Enable Citation Format Check, or expand Custom Check and select the relevant formatting checks. Citation Consistency Check alone does not run formatting checks.
3. Check positive and negative examples. Include legitimate exceptions, different reference types, and punctuation variants.
4. Import an actual paper in Word and PDF. Check the reference section, entry boundaries, detected citations, issue locations, and report/export results.
5. Export and reimport the rule set to check that it still works. Record the tested scope and known limitations in `description`.

In the web version, rules are saved in the current browser. In the desktop app, they are saved on your device. Imported names, descriptions, and messages stay in the language used by their author. Changing the interface language does not rewrite the JSON.

## Capability boundaries

Standalone patterns check individual citations or reference entries that CiteRev has recognized. They cannot add citation systems, change how references are split, perform OCR, detect italics from text alone, compare distant entries, dynamically count complex author lists, reliably apply different checks by publication type, or fully implement a style such as Chicago. Custom rules do not replace manual review or verification against public source records.

## AI authoring brief

Provide the AI with this guide, official style requirements, and representative citations and references. Ask it to:

1. Choose an APA-based rule set or a standalone rule set with a clear scope.
2. State what existing parser and schema capabilities can express. Identify unsupported requirements explicitly.
3. Use only supported fields and static regular expressions; do not invent configuration options or claim full style support from a few patterns.
4. Supply positive and negative examples for each check, including legitimate exceptions.
5. Return valid importable JSON and describe the checks that still require human review.

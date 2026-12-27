///|
/// One target field in target order. Positions begin at 1 on both sides.
#derive(ToJson)
pub struct Column {
  position : Int32
  origin : Int32?
  kind : String
  moved : Bool
}

///|
#derive(ToJson)
pub struct Conflict {
  kind : String
  source : Array[Int32]
  target : Array[Int32]
}

///|
#derive(ToJson)
pub struct Manifest {
  format : String
  status : String
  source : Profile
  target : Profile
  columns : Array[Column]
  removed : Array[Int32]
  conflicts : Array[Conflict]
}

///|
// Browser and Node expose the same Unicode normalization API. Avoid
// locale-dependent matching and keep each original header for review.
extern "js" fn folded(label : String) -> String =
  #|(label) => label.normalize('NFC').toLowerCase().normalize('NFC')

///|
// Treat separators and case as candidate formatting differences. Never fold
// accents or discard other punctuation. C++ and C remain different keys.
fn key_of(label : String) -> String {
  let key = StringBuilder()
  for c in folded(label) {
    if !c.is_whitespace() && c != '-' && c != '_' && c != '.' {
      key.write_char(c)
    }
  }
  key.to_string()
}

///|
fn index_by(keys : Array[String]) -> Map[String, Array[Int32]] {
  let index : Map[String, Array[Int32]] = Map([])
  for i, key in keys {
    let positions = index.get_or_init(key, () => [])
    positions.push(i + 1)
  }
  index
}

///|
/// Compare structural metadata. Invalid input blocks all field suggestions.
/// Distinct target fields can never inherit the same source automatically.
pub fn compare(before : String, after : String) -> Manifest {
  let source = scan(before)
  let target = scan(after)
  let columns : Array[Column] = []
  let removed : Array[Int32] = []
  let conflicts : Array[Conflict] = []
  fn result(status : String) -> Manifest {
    {
      format: "table-trace/v1",
      status,
      source,
      target,
      columns,
      removed,
      conflicts,
    }
  }
  if !source.issues.is_empty() || !target.issues.is_empty() {
    return result("invalid")
  }
  let a = source.headers.map(key_of)
  let b = target.headers.map(key_of)
  let left = index_by(a)
  let right = index_by(b)
  let seen : Map[String, Bool] = Map([])
  let blocked : Map[String, Bool] = Map([])
  // Source order, then previously unseen keys in target order. Avoid relying
  // on the iteration order of a map in exported files.
  fn check_group(key : String) -> Unit {
    if seen.contains(key) {
      return
    }
    seen[key] = true
    let old = left.get_or_default(key, [])
    let next = right.get_or_default(key, [])
    if key == "" || old.length() > 1 || next.length() > 1 {
      blocked[key] = true
      let kind = if key == "" { "empty_name" } else { "collision" }
      conflicts.push({ kind, source: old, target: next, })
    }
  }
  for key in a {
    check_group(key)
  }
  for key in b {
    check_group(key)
  }
  for i, key in a {
    if !right.contains(key) && !blocked.contains(key) {
      removed.push(i + 1)
    }
  }
  let mut review = !removed.is_empty() || !conflicts.is_empty()
  for i, key in b {
    let position = i + 1
    if blocked.contains(key) {
      columns.push({ position, origin: None, kind: "resolve", moved: false, })
      continue
    }
    match left.get(key) {
      None => {
        columns.push({ position, origin: None, kind: "add", moved: false, })
        review = true
      }
      Some(indices) => {
        let origin = indices[0]
        let rename = source.headers[origin - 1] != target.headers[i]
        let kind = if rename { "rename" } else { "keep" }
        columns.push({
          position,
          origin: Some(origin),
          kind,
          moved: position != origin,
        })
        if rename {
          review = true
        }
      }
    }
  }
  result(if review { "review" } else { "ready" })
}

///|
/// The browser workbench and local CLI call this same MoonBit entry point.
#export_name("analyze")
pub fn analyze(before : String, after : String) -> String {
  @json.to_json(compare(before, after)).stringify()
}

///|
// Logical records count the header as record 1. No data cells are retained.
#derive(ToJson)
pub struct Issue {
  record : Int32
  column : Int32
  code : String
  message : String
}

///|
#derive(ToJson)
pub struct Profile {
  headers : Array[String]
  rows : Int32
  issues : Array[Issue]
  omitted : Int32
}

///|
#derive(Eq)
priv enum FieldState {
  Start
  Plain
  Quoted
  Closed
}

///|
/// Scan a comma-separated snapshot once. Ignore blank lines outside fields,
/// preserve spaces and embedded line endings, and never guess a broken quote.
pub fn scan(input : String) -> Profile {
  let headers : Array[String] = []
  let issues : Array[Issue] = []
  let field = StringBuilder()
  let mut records = 0
  let mut omitted = 0
  let mut column = 1
  let mut mode = Start
  let mut first = true
  let mut after_cr = false
  fn issue(at : Int32, code : String, message : String) -> Unit {
    if issues.length() < 20 {
      issues.push({ record: records + 1, column: at, code, message, })
    } else {
      omitted += 1
    }
  }
  fn profile() -> Profile {
    let rows = if records == 0 { 0 } else { records - 1 }
    { headers, rows, issues, omitted, }
  }
  fn finish_field() -> Unit {
    if records == 0 {
      headers.push(field.to_string())
      field.reset()
    }
    mode = Start
  }
  fn finish_record() -> Unit {
    if mode == Start && column == 1 {
      return
    }
    finish_field()
    let expected = headers.length()
    if column != expected {
      let at = if column > expected { expected + 1 } else { column + 1 }
      issue(at, "row_width", "Expected \{expected} fields, found \{column}.")
    }
    records += 1
    column = 1
  }
  if input.length() > 524288 {
    issue(1, "size_limit", "Snapshot exceeds 524288 UTF-16 code units.")
    return profile()
  }
  for c in input {
    if first {
      first = false
      if c == '\u{FEFF}' {
        continue
      }
    }
    if after_cr {
      after_cr = false
      if c == '\n' {
        continue
      }
    }
    if mode == Quoted {
      if c == '"' {
        mode = Closed
      } else if records == 0 {
        field.write_char(c)
      }
      continue
    }
    match c {
      '\n' | '\r' => {
        finish_record()
        after_cr = c == '\r'
      }
      ',' => {
        finish_field()
        column += 1
        if column > 256 {
          issue(column, "column_limit", "Use a maximum of 256 columns.")
          return profile()
        }
      }
      '"' =>
        match mode {
          Start => mode = Quoted
          Closed => {
            if records == 0 {
              field.write_char('"')
            }
            mode = Quoted
          }
          _ => {
            issue(column, "bare_quote", "Quote inside an unquoted field.")
            return profile()
          }
        }
      _ => {
        if mode == Closed {
          issue(column, "after_quote", "Unexpected text after a closing quote.")
          return profile()
        }
        mode = Plain
        if records == 0 {
          field.write_char(c)
        }
      }
    }
  }
  if mode == Quoted {
    issue(column, "open_quote", "Missing closing quote.")
    return profile()
  }
  finish_record()
  if records == 0 {
    issue(1, "empty", "A header row is required.")
  }
  profile()
}

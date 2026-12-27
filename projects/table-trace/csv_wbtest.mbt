///|
test "a leading BOM and quoted multiline header survive CRLF input" {
  let s = scan(
    "\u{FEFF}id,\"City,\r\ncountry\",\"He said \"\"hi\"\"\"\r\n1,\"X,Y\",ok\r\n",
  )
  assert_true(s.headers == ["id", "City,\r\ncountry", "He said \"hi\""])
  assert_true(s.rows == 1 && s.issues.is_empty())
}

///|
test "a multiline body field counts as one logical record" {
  let s = scan("x,y\n\"one\ntwo\nthree\",n\n3,4")
  assert_true(s.rows == 2 && s.issues.is_empty())
}

///|
test "a blank line differs from an explicit pair of empty fields" {
  let s = scan("\r\nname,\n\n,\r\n\nend,ok")
  assert_true(s.headers == ["name", ""])
  assert_true(s.rows == 2 && s.issues.is_empty())
}

///|
test "short and long rows identify the offending logical record" {
  let s = scan("name,count\nonly one\n1,2,3\nok,2\n")
  assert_true(s.rows == 3 && s.issues.length() == 2)
  assert_true(s.issues[0].record == 2 && s.issues[0].column == 2)
  assert_true(s.issues[1].record == 3 && s.issues[1].column == 3)
  assert_true(s.issues[1].code == "row_width")
}

///|
test "invalid quote transitions have separate diagnostics" {
  assert_true(scan("a,b\nx,\"abc").issues[0].code == "open_quote")
  assert_true(scan("a,b\n\"a\"x,2").issues[0].code == "after_quote")
  assert_true(scan("a,b\nx\"z,2").issues[0].code == "bare_quote")
}

///|
test "a header alone and a Unicode header are both valid" {
  let s = scan("城市,🌙,a-b")
  assert_true(s.headers == ["城市", "🌙", "a-b"])
  assert_true(s.rows == 0 && s.issues.is_empty())
  assert_true(scan("\"\"").headers == [""])
}

///|
test "empty inputs and a runaway number of fields fail closed" {
  assert_true(scan("\u{FEFF}\r\n").issues[0].code == "empty")
  assert_true(scan(",".repeat(256)).issues[0].code == "column_limit")
  assert_true(scan("q".repeat(524289)).issues[0].code == "size_limit")
}

///|
test "the issue log is bounded but the row count remains exact" {
  let s = scan("name,qty\n" + "a\n".repeat(32))
  assert_true(s.rows == 32)
  assert_true(s.issues.length() == 20 && s.omitted == 12)
}

///|
test "exact labels move without becoming renames" {
  let plan = compare("city,id,name", "id,name,city")
  assert_true(plan.status == "ready" && plan.columns.length() == 3)
  assert_true(plan.columns[0].origin == Some(2))
  assert_true(plan.columns[0].kind == "keep" && plan.columns[0].moved)
  assert_true(plan.removed.is_empty() && plan.conflicts.is_empty())
}

///|
test "compatible formatting changes merit human review" {
  let plan = compare(" Full_Name ,id,ZIP.Code", "id,full name,zip-code")
  assert_true(plan.status == "review")
  assert_true(plan.columns[1].kind == "rename")
  assert_true(plan.columns[1].origin == Some(1))
  assert_true(plan.columns[1].moved && !plan.columns[2].moved)
}

///|
test "one source and two equivalent targets cannot share an origin" {
  let plan = compare("user_id,city", "User ID,user-id,city")
  assert_true(plan.status == "review")
  assert_true(plan.conflicts.length() == 1)
  assert_true(
    plan.conflicts[0].source == [1] && plan.conflicts[0].target == [1, 2],
  )
  assert_true(plan.columns[0].origin == None && plan.columns[1].origin == None)
  assert_true(plan.columns[0].kind == "resolve")
  assert_true(plan.columns[2].origin == Some(2))
}

///|
test "duplicate exact name and blank fields never match automatically" {
  let plan = compare("id,id,,price", "id,_,price")
  assert_true(plan.conflicts.length() == 2)
  assert_true(plan.conflicts[0].kind == "collision")
  assert_true(plan.conflicts[1].kind == "empty_name")
  assert_true(
    plan.columns[0].kind == "resolve" && plan.columns[1].kind == "resolve",
  )
  assert_true(plan.removed.is_empty())
}

///|
test "new values and missing values stay distinct" {
  let plan = compare("id,sum,country", "id,total,region")
  assert_true(plan.status == "review")
  assert_true(plan.removed == [2, 3])
  assert_true(plan.columns[1].kind == "add" && plan.columns[1].origin == None)
  assert_true(plan.columns[2].kind == "add")
}

///|
test "non Latin characters, emoji and meaningful punctuation survive" {
  let plan = compare(
    "城市代码,🌧,C++,MÉTÉO", "城市 代码,🌧,C,météo",
  )
  assert_true(plan.columns[0].kind == "rename")
  assert_true(plan.columns[1].kind == "keep")
  assert_true(plan.columns[2].kind == "add")
  assert_true(plan.columns[3].kind == "rename")
  assert_true(plan.removed == [3])
}

///|
test "NFC matches decomposed spellings while distinct accents stay distinct" {
  let plan = compare("Cafe\u{0301},nino", "Café,niño")
  assert_true(plan.columns[0].kind == "rename")
  assert_true(plan.columns[1].kind == "add" && plan.removed == [2])
}

///|
test "an input error blocks mapping even if all headers align" {
  let plan = compare("x,y\nbad", "x,y\n2,3")
  assert_true(plan.status == "invalid")
  assert_true(plan.source.issues[0].record == 2)
  assert_true(plan.columns.is_empty())
}

///|
test "only header and structural facts enter the manifest" {
  let a = analyze("a,b\nLANTERN_DEMO,42", "b,a\n1,2")
  let b = analyze("a,b\nordinary,0", "b,a\nx,y")
  assert_true(a == b)
  assert_false(a.contains("LANTERN_DEMO"))
  assert_true(a.contains("table-trace/v1"))
}

///|
test "a collision that exists only on the old side is still reported" {
  let plan = compare("a,A,z", "z,b")
  assert_true(plan.conflicts[0].source == [1, 2])
  assert_true(plan.conflicts[0].target.is_empty())
  assert_true(plan.removed.is_empty())
}

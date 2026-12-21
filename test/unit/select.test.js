suite('Cursor::select()', function() {
  var cursor = Cursor();
  cursor.selectionChanged = noop;

  function assertSelection(A, B, leftEnd, rightEnd) {
    var lca = leftEnd.parent, frag = Fragment(leftEnd, rightEnd || leftEnd);

    (function eitherOrder(A, B) {

      var count = 0;
      lca.selectChildren = function(leftEnd, rightEnd) {
        count += 1;
        assert.equal(frag.ends[L], leftEnd);
        assert.equal(frag.ends[R], rightEnd);
        return Node.p.selectChildren.apply(this, arguments);
      };

      Point.p.init.call(cursor, A.parent, A[L], A[R]);
      cursor.startSelection();
      Point.p.init.call(cursor, B.parent, B[L], B[R]);
      assert.equal(cursor.select(), true);
      assert.equal(count, 1);

      return eitherOrder;
    }(A, B)(B, A));
  }

  var parent = Node();
  var child1 = Node().adopt(parent, parent.ends[R], 0);
  var child2 = Node().adopt(parent, parent.ends[R], 0);
  var child3 = Node().adopt(parent, parent.ends[R], 0);
  var A = Point(parent, 0, child1);
  var B = Point(parent, child1, child2);
  var C = Point(parent, child2, child3);
  var D = Point(parent, child3, 0);
  var pt1 = Point(child1, 0, 0);
  var pt2 = Point(child2, 0, 0);
  var pt3 = Point(child3, 0, 0);

  test('same parent, one Node', function() {
    assertSelection(A, B, child1);
    assertSelection(B, C, child2);
    assertSelection(C, D, child3);
  });

  test('same Parent, many Nodes', function() {
    assertSelection(A, C, child1, child2);
    assertSelection(A, D, child1, child3);
    assertSelection(B, D, child2, child3);
  });

  test('Point next to parent of other Point', function() {
    assertSelection(A, pt1, child1);
    assertSelection(B, pt1, child1);

    assertSelection(B, pt2, child2);
    assertSelection(C, pt2, child2);

    assertSelection(C, pt3, child3);
    assertSelection(D, pt3, child3);
  });

  test('Points\' parents are siblings', function() {
    assertSelection(pt1, pt2, child1, child2);
    assertSelection(pt2, pt3, child2, child3);
    assertSelection(pt1, pt3, child1, child3);
  });

  test('Point is sibling of parent of other Point', function() {
    assertSelection(A, pt2, child1, child2);
    assertSelection(A, pt3, child1, child3);
    assertSelection(B, pt3, child2, child3);
    assertSelection(pt1, D, child1, child3);
    assertSelection(pt1, C, child1, child2);
  });

  test('same Point', function() {
    Point.p.init.call(cursor, A.parent, A[L], A[R]);
    cursor.startSelection();
    assert.equal(cursor.select(), false);
  });

  test('different trees', function() {
    var anotherTree = Node();

    Point.p.init.call(cursor, A.parent, A[L], A[R]);
    cursor.startSelection();
    Point.p.init.call(cursor, anotherTree, 0, 0);
    assert.throws(function() { cursor.select(); });

    Point.p.init.call(cursor, anotherTree, 0, 0);
    cursor.startSelection();
    Point.p.init.call(cursor, A.parent, A[L], A[R]);
    assert.throws(function() { cursor.select(); });
  });

  test('stale anticursor producing half-empty or empty fragment returns false', function() {
    var localParent = Node();
    var c1 = Node().adopt(localParent, 0, 0);
    var disowned = Node().adopt(localParent, c1, 0);
    var disownedChild = Node().adopt(disowned, 0, 0);
    disowned.disown();

    // leftEnd is Point at right end of localParent (leftEnd[R] === 0),
    // rightEnd is disowned Node (still has .parent === localParent)
    Point.p.init.call(cursor, disowned, disownedChild, 0);
    cursor.startSelection();
    Point.p.init.call(cursor, localParent, c1, 0);
    delete cursor.selection;
    assert.equal(cursor.select(), false);
    assert.ok(!cursor.selection);

    // rightEnd is Point at left end of localParent (rightEnd[L] === 0),
    // leftEnd is disowned Node
    var disownedLeft = Node().adopt(localParent, 0, c1);
    var disownedLeftChild = Node().adopt(disownedLeft, 0, 0);
    disownedLeft.disown();
    Point.p.init.call(cursor, localParent, 0, c1);
    cursor.startSelection();
    Point.p.init.call(cursor, disownedLeft, disownedLeftChild, 0);
    delete cursor.selection;
    assert.equal(cursor.select(), false);
    assert.ok(!cursor.selection);

    // both endpoints unwrap to falsy
    var emptyParent = Node();
    var staleNode = Node().adopt(emptyParent, 0, 0);
    staleNode.disown();
    Point.p.init.call(cursor, emptyParent, staleNode, 0);
    cursor.startSelection();
    Point.p.init.call(cursor, emptyParent, 0, 0);
    delete cursor.selection;
    assert.equal(cursor.select(), false);
    assert.ok(!cursor.selection);
  });

  test('renderLatexMath clears anticursor so subsequent select does not throw', function() {
    var mq = MathQuill.MathField($('<span></span>').appendTo('#mock')[0]);
    try {
      var ctrlr = mq.__controller;
      mq.latex('x');
      mq.select();
      assert.ok(ctrlr.cursor.anticursor);

      mq.latex('');
      assert.ok(!ctrlr.cursor.anticursor);

      if (!ctrlr.cursor.anticursor) ctrlr.cursor.startSelection();
      assert.equal(ctrlr.seek(ctrlr.root.jQ, 0, 0).cursor.select(), false);
    } finally {
      $(mq.el()).remove();
    }
  });
});

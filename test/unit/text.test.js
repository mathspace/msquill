suite('text', function() {

  function fromLatex(latex) {
    var block = latexMathParser.parse(latex);
    block.jQize();

    return block;
  }

  function assertSplit(jQ, prev, next) {
    var dom = jQ[0];

    if (prev) {
      assert.ok(dom.previousSibling instanceof Text);
      assert.equal(prev, dom.previousSibling.data);
    }
    else {
      assert.ok(!dom.previousSibling);
    }

    if (next) {
      assert.ok(dom.nextSibling instanceof Text);
      assert.equal(next, dom.nextSibling.data);
    }
    else {
      assert.ok(!dom.nextSibling);
    }
  }

  test('changes the text nodes as the cursor moves around', function() {
    var block = fromLatex('\\text{abc}');
    var ctrlr = Controller({ __options: 0 }, block);
    var cursor = ctrlr.cursor.insAtRightEnd(block);

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, 'abc', null);

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, 'ab', 'c');

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, 'a', 'bc');

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, null, 'abc');

    ctrlr.moveRight();
    assertSplit(cursor.jQ, 'a', 'bc');

    ctrlr.moveRight();
    assertSplit(cursor.jQ, 'ab', 'c');

    ctrlr.moveRight();
    assertSplit(cursor.jQ, 'abc', null);
  });

  // Drag-selecting inside \text{} rewrites cursor.anticursor. select() must
  // still see a correct ancestors map (MONOLITH-UI-8JMH).
  suite('mouse-selecting within a text block', function() {
    var mq;

    setup(function() {
      mq = MathQuill.MathField($('<span></span>').appendTo('#mock')[0]);
      mq.latex('\\text{abcde}');
    });

    teardown(function() {
      $(mq.el()).remove();
    });

    // TextBlock.seek's first guess ignores pageX (it divides by the .text
    // method's arity). The following walk uses cursor.offset(), so stub that
    // to 10px per character and the block's width so the guess stays finite.
    function stubSeekGeometry(textBlock, cursor) {
      textBlock.jQ.width = function() { return 100; };
      textBlock.jQ.offset = function() { return { left: 0, top: 0 }; };
      cursor.offset = function() {
        var index = cursor[L] && cursor[L].text ? cursor[L].text.length : 0;
        return { left: index * 10, top: 0 };
      };
    }

    function dragSelect(fromIndex, toIndex) {
      var ctrlr = mq.__controller;
      var cursor = ctrlr.cursor;
      var textBlock = ctrlr.root.ends[L];
      stubSeekGeometry(textBlock, cursor);

      var textSpan = textBlock.jQ;
      ctrlr.seek(textSpan, fromIndex * 10, 0).cursor.startSelection();
      ctrlr.seek(textSpan, toIndex * 10, 0).cursor.select();
      return cursor;
    }

    test('selects across a re-inserted anticursor without throwing', function() {
      var cursor = dragSelect(1, 4);
      var textBlock = mq.__controller.root.ends[L];
      var root = mq.__controller.root;

      assert.equal(cursor.selection.join('latex'), 'bcd');
      assert.equal(cursor.anticursor.ancestors[textBlock.id], cursor.anticursor);
      assert.equal(cursor.anticursor.ancestors[root.id], textBlock);
    });

    test('selects when the drag moves back toward the left', function() {
      var cursor = dragSelect(4, 1);
      assert.equal(cursor.selection.join('latex'), 'bcd');
    });

    test('re-copies the anticursor when the position does not change', function() {
      var ctrlr = mq.__controller;
      var cursor = ctrlr.cursor;
      var textBlock = ctrlr.root.ends[L];
      stubSeekGeometry(textBlock, cursor);

      ctrlr.seek(textBlock.jQ, 10, 0).cursor.startSelection();
      ctrlr.seek(textBlock.jQ, 10, 0).cursor.select();

      assert.equal(cursor.select(), false);
      assert.equal(cursor.anticursor.ancestors[textBlock.id], cursor.anticursor);

      cursor.insAtRightEnd(textBlock);
      assert.equal(cursor.select(), true);
      assert.equal(cursor.selection.join('latex'), 'bcde');
    });
  });
});

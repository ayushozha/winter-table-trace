"""A valid map, source correction, local uploads and privacy-preserving export."""
import json
from playwright.sync_api import expect

def run(p,narrow,snap,out):
    del out
    q=p.locator
    a,b='#source textarea','#target textarea'
    first='#after button:nth-child(1)'
    points={'a':a,'b':b,'lines':'#links','fields':'#wires','head':'h1','json':'[data-panel=json]','export':'#export'}
    expect(q('#after button')).to_have_count(5)
    expect(q('#before button')).to_have_count(5)
    expect(q('#legend')).to_contain_text('2 renamed')
    expect(q('#legend')).to_contain_text('2 moved')
    expect(q(first)).to_contain_text('Order ID')
    expect(q('#after button:nth-child(3)')).to_contain_text('Rename + move')
    assert q('#links path').count()==6
    def check_connections():
        gaps=p.evaluate("""()=>{
          const diffs=[]
          for(const path of document.querySelectorAll('#links path')){
            for(const [side,k] of [['before',0],['after',path.getTotalLength()]]){
              const dot=document.querySelector('#'+side+' [data-path="'+path.dataset.path+'"]')
              if(!dot)continue
              const anchor=path.getPointAtLength(k).matrixTransform(path.getScreenCTM())
              const r=dot.getBoundingClientRect()
              diffs.push(Math.abs(anchor.y-r.top-r.height/2),Math.abs(anchor.x-(side==='before'?r.right:r.left)))
            }
          }
          return diffs
        }""")
        assert gaps and max(gaps)<1.25,gaps
    check_connections()
    expect(q('#export')).to_be_enabled()
    snap('start',points)
    q('#before button:nth-child(2)').focus()
    expect(q('#after .is-active')).to_have_count(1)
    expect(q('#after .is-active')).to_contain_text('full_name')
    snap('track',{'from':'#before .is-active','to':'#after .is-active','lines':'#links'})
    q('#before button:nth-child(2)').press('Enter')
    expect(q('#detail')).to_contain_text('Source 2 → Target 3')
    expect(q('#detail')).to_contain_text('Suggested rename')
    snap('inspect',{'box':'#modal','close':'#modal button'})
    p.keyboard.press('Escape')
    q('#swap').click()
    expect(q('#source h2')).to_have_text('january.csv')
    expect(q('#after button:nth-child(5)')).to_contain_text('Legacy Ref')
    q('#examples').select_option('duplicate')
    expect(q('#alerts')).to_contain_text('Review conflicting')
    expect(q(first)).to_contain_text('Review')
    check_connections()
    snap('conflict',{'alert':'#alerts','first':first,'source':a})
    q(first).click()
    expect(q('#detail')).to_contain_text('Source positions 1, 2')
    q('#modal button').click()
    q(a).fill('legacy_id,Account ID,city,region\n12,72,Oslo,NO')
    expect(q('#alerts')).to_be_empty()
    expect(q(first)).to_contain_text('Moved')
    snap('fixed',{'old':'#before','new':'#after','lines':'#links'})
    q('#examples').select_option('invalid')
    expect(q('#alerts')).to_contain_text('record 3, field 3')
    expect(q('#export')).to_be_disabled()
    expect(q('#wires')).to_be_hidden()
    snap('invalid',{'source':a,'alert':'#alerts'})
    q(a).fill('sku,description,stock\n12,"Small, red",5\n13,Blue,2')
    expect(q('#export')).to_be_enabled()
    expect(q('#after button')).to_have_count(3)
    snap('repaired',{'source':a,'map':'#wires'})
    q('#examples').select_option('orders')
    q('[data-panel=json]').click()
    expect(q('#json')).to_be_visible()
    report=json.loads(q('#json').text_content())
    assert report['status']=='review' and report['removed']==[5]
    assert [c.get('origin') for c in report['columns']]==[1,3,2,4,None]
    snap('json',{'json':'#json','export':'#export','panel':'[data-panel=map]'})
    with p.expect_download() as info:
        q('#export').click()
    assert info.value.suggested_filename=='table-trace.json'
    data=info.value.path().read_text(encoding='utf-8')
    assert json.loads(data)==report and 'Ada Finch' not in data and 'Lin Park' not in data
    q('[data-panel=map]').click()
    q('#examples').select_option('blank')
    expect(q('#export')).to_be_disabled()
    for pane,file,value in [
        ('#source','one.csv','"Name, display",x\n1,2'),
        ('#target','two.csv','X,"Name, display"\n2,1')
    ]:
        q(pane+' input').set_input_files({'name':file,'mimeType':'text/csv','buffer':value.encode('utf-8')})
        expect(q(pane+' h2')).to_have_text(file)
    expect(q('#export')).to_be_enabled()
    expect(q('#after button')).to_have_count(2)
    expect(q('#legend')).to_contain_text('2 moved')
    q('#target input').set_input_files({'name':'broken.csv','mimeType':'text/csv','buffer':b'\xff\x88\xff'})
    expect(q('#file-error')).to_be_visible()
    expect(q('#target h2')).to_have_text('two.csv')
    q(a).fill('<img src=x onerror=alert(1)>,x\n1,2')
    expect(q('#before')).to_contain_text('<img src=x')
    expect(q('#before img')).to_have_count(0)
    q('#guide').click()
    expect(q('#detail')).to_contain_text('Body values')
    q('#modal button').click()
    q('#examples').select_option('orders')
    expect(q('#after button')).to_have_count(5)

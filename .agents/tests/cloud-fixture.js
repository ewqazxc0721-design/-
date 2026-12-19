const assert = require("node:assert/strict");

function cloudTable(){
  const db={row:null,reads:0,attempts:0,writes:0};
  db.client={
    auth:{getUser:async()=>({data:{user:{id:"tester"}}})},
    from(name){
      assert.equal(name,"app_state");
      const filters={};
      let update,insert;
      return {
        select(){return this;},limit(){return this;},abortSignal(){return this;},
        eq(key,value){filters[key]=value;return this;},
        insert(data){insert=data;return this;},update(data){update=data;return this;},
        async then(resolve,reject){
          try{
            if(!update&&!insert){
              db.reads++;
              if(db.offline) throw Error("offline");
              await db.onRead?.();
              return resolve({data:db.invalid?null:db.row?[structuredClone(db.row)]:[]});
            }
            db.attempts++;
            const error=db.validateWrite?.(insert||update);
            if(error)return resolve({error});
            await db.beforeWrite?.();
            if(update){
              assert.equal(filters.user_id,"tester");
              for(const [key,value] of Object.entries(filters)){
                const actual=key.startsWith("form_json->>")?db.row.form_json[key.slice(12)]:db.row[key];
                if(value!==actual) return resolve({data:[]});
              }
            }
            if(insert && db.row) return resolve({error:{code:"23505"}});
            db.writes++;
            db.row=structuredClone({...db.row,...(insert||update)});
            await db.afterWrite?.();
            resolve({data:[structuredClone(db.row)]});
          }catch(error){reject(error);}
        }
      };
    }
  };
  return db;
}

module.exports = { cloudTable };

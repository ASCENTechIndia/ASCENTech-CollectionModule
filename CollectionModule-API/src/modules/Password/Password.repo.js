const oracledb = require("oracledb");
const { executeQuery } = require("../../db/queryExecutor");
const { executeProcedure } = require("../../db/procedureExecutor");
const { cleanUserId } = require("../../utils/cleanUserId");

async function resetPwd(userId, loggedInUser) {
  // const fullUserId = "E" + String(userId).trim();
  // const password = "Cbi2024!";

  // await executeQuery(
  //   `UPDATE etech_cm.aoup_usermst_def
  //    SET var_usermst_password1 = :password
  //    WHERE var_usermst_userid = :userId`,
  //   { userId: fullUserId, password },
  //   { autoCommit: true }
  // );

  // await executeQuery(
  //   `UPDATE asadmins_cm.aoup_user_def
  //    SET var_user_password1 = :password
  //    WHERE var_user_username = :userId`,
  //   { userId: fullUserId, password },
  //   { autoCommit: true }
  // );

  // return {password };

  const fullUserId = "E" + String(userId).trim();
  const password = "Cbi2024!";
  const companyId = cleanUserId(loggedInUser)
  await executeQuery(
    `UPDATE ETECH_CM.AOUP_USERMST_DEF U
    SET U.VAR_USERMST_PASSWORD1 = :password
    
    WHERE U.VAR_USERMST_USERID = :fullUserId
    
    AND EXISTS
    (
        SELECT 1
        FROM AOUP_COMPANY_AGENCY_MAP CAM
    
        INNER JOIN AOUP_AGENCY_FOS_MAP M
            ON M.NUM_AGENCY_ID = CAM.NUM_TO_ENTITYID
          AND M.VAR_STATUS = 'ACTIVE'
    
        WHERE CAM.NUM_FROM_ENTITYID = :companyId
          AND CAM.VAR_STATUS = 'ACTIVE'
          AND 'E' || M.NUM_FOS_ID = U.VAR_USERMST_USERID
    )`,
    { password, fullUserId, companyId },
    { autoCommit: true },
  );

  await executeQuery(
    `UPDATE ASADMINS_CM.AOUP_USER_DEF U
    SET U.VAR_USER_PASSWORD1 = :password
    
    WHERE U.VAR_USER_USERNAME = :fullUserId
    
    AND EXISTS
    (
        SELECT 1
        FROM AOUP_COMPANY_AGENCY_MAP CAM
    
        INNER JOIN AOUP_AGENCY_FOS_MAP M
            ON M.NUM_AGENCY_ID = CAM.NUM_TO_ENTITYID
          AND M.VAR_STATUS = 'ACTIVE'
    
        WHERE CAM.NUM_FROM_ENTITYID = :companyId
          AND CAM.VAR_STATUS = 'ACTIVE'
          AND 'E' || M.NUM_FOS_ID = U.VAR_USER_USERNAME
    )`,
    { password, fullUserId, companyId },
    { autoCommit: true },
  );

  return { password };
}

async function getusertypeanddesig(userId) {
  let sql = `
    select 
        a.var_usermst_userid,
        a.NUM_USERMST_DESGID,
        a.NUM_USERMST_USERTYPE
    from etech_cm.aoup_usermst_def a
    left outer join etech_cm.aoup_userlevelmst_def b 
        on b.var_userlevelmst_id = a.var_usermst_status  
    inner join etech_cm.branchlist c 
        on c.brid = a.num_usermst_brid  
    where a.var_usermst_userid = 'E' || :userId
    and a.VAR_USERMST_STATUS != 'I'
  `;

  const binds = { userId: String(userId).trim() };

  const result = await executeQuery(sql, binds);
  return result.rows || [];
}

async function changepwdIns(payload) {
  const statement = `
    BEGIN
      etech_cm.aoup_changepassword_ins(
        :in_UserId,
        :in_OldPassword,
        :in_NewPassword, 
        :out_ErrorCode,
        :out_ErrorMsg
      );
    END;
  `;

  const cleanUserId = String(payload.userId).trim();
  const fullUserId = cleanUserId.startsWith("E")
    ? cleanUserId
    : "E" + cleanUserId;

  const binds = {
    in_UserId: fullUserId,
    in_OldPassword: payload.oldPassword,
    in_NewPassword: payload.newPassword,
    out_ErrorCode: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    out_ErrorMsg: {
      dir: oracledb.BIND_OUT,
      type: oracledb.STRING,
      maxSize: 10000,
    },
  };

  const result = await executeProcedure({ statement, binds, useTx: false });
  return result.outBinds;
}

module.exports = {
  resetPwd,
  getusertypeanddesig,
  changepwdIns,
};

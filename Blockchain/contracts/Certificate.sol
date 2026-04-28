// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract Certificate {

    struct Certificate {
        bool exists;
        string studentName;
        string course;
        string studentId;
        string issueDate;
        string expiryDate;
        string issuerName;
        address issuer;
        uint256 timestamp;
        string metadata;
    }

    mapping(string => Certificate) private certificates;
    mapping(address => bool) public authorizedIssuers;
    mapping(string => address) public certificateIssuers;

    event CertificateStored(string indexed certHash, string studentName, address indexed issuer, uint256 timestamp);
    event CertificateVerified(string indexed certHash, bool valid, address indexed verifier);
    event IssuerAdded(address indexed issuer);
    event CertificateRevoked(string indexed certHash);

    modifier onlyAuthorized() {
        require(authorizedIssuers[msg.sender], "Not authorized to issue certificates");
        _;
    }

    constructor() {
        authorizedIssuers[msg.sender] = true;
    }

    function addIssuer(address _issuer) public {
        authorizedIssuers[_issuer] = true;
        emit IssuerAdded(_issuer);
    }

    function storeCertificate(
        string memory certHash,
        string memory studentName,
        string memory course,
        string memory studentId,
        string memory issueDate,
        string memory expiryDate,
        string memory issuerName,
        string memory metadata
    ) public onlyAuthorized {
        require(!certificates[certHash].exists, "Certificate already exists");

        certificates[certHash] = Certificate({
            exists: true,
            studentName: studentName,
            course: course,
            studentId: studentId,
            issueDate: issueDate,
            expiryDate: expiryDate,
            issuerName: issuerName,
            issuer: msg.sender,
            timestamp: block.timestamp,
            metadata: metadata
        });

        certificateIssuers[certHash] = msg.sender;
        emit CertificateStored(certHash, studentName, msg.sender, block.timestamp);
    }

    function getCertificate(string memory certHash) public view returns (
        bool exists,
        string memory studentName,
        string memory course,
        string memory studentId,
        string memory issueDate,
        string memory expiryDate,
        string memory issuerName,
        address issuer,
        uint256 timestamp,
        string memory metadata
    ) {
        Certificate memory cert = certificates[certHash];
        return (
            cert.exists,
            cert.studentName,
            cert.course,
            cert.studentId,
            cert.issueDate,
            cert.expiryDate,
            cert.issuerName,
            cert.issuer,
            cert.timestamp,
            cert.metadata
        );
    }

    function verifyCertificate(string memory certHash) public view returns (bool) {
        return certificates[certHash].exists;
    }

    function revokeCertificate(string memory certHash) public onlyAuthorized {
        require(certificates[certHash].exists, "Certificate does not exist");
        delete certificates[certHash];
        emit CertificateRevoked(certHash);
    }

    function getIssuer(string memory certHash) public view returns (address) {
        return certificateIssuers[certHash];
    }

    function isIssuer(address _issuer) public view returns (bool) {
        return authorizedIssuers[_issuer];
    }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract CertificateVerification {

    struct Certificate {
        bool exists;
        string studentName;
        string studentId;
        string courseName;
        string issueDate;
        string expiryDate;
        string issuer;
        address issuerAddress;
        uint256 timestamp;
    }

    mapping(string => Certificate) private certificates;
    mapping(address => bool) public authorizedIssuers;
    address public contractOwner;
    uint256 private certificateCount;

    event CertificateIssued(string indexed certHash, string studentName, address indexed issuer, uint256 timestamp);
    event CertificateVerified(string indexed certHash, bool valid);
    event IssuerAdded(address indexed issuer);
    event IssuerRemoved(address indexed issuer);

    modifier onlyOwner() {
        require(msg.sender == contractOwner, "Only owner can call");
        _;
    }

    modifier onlyAuthorized() {
        require(authorizedIssuers[msg.sender] || msg.sender == contractOwner, "Not authorized");
        _;
    }

    constructor() {
        contractOwner = msg.sender;
        authorizedIssuers[msg.sender] = true;
    }

    function addIssuer(address _issuer) public onlyOwner {
        authorizedIssuers[_issuer] = true;
        emit IssuerAdded(_issuer);
    }

    function removeIssuer(address _issuer) public onlyOwner {
        authorizedIssuers[_issuer] = false;
        emit IssuerRemoved(_issuer);
    }

    function isAuthorized(address _issuer) public view returns (bool) {
        return authorizedIssuers[_issuer] || _issuer == contractOwner;
    }

    function issueCertificate(
        string memory certHash,
        string memory _studentName,
        string memory _studentId,
        string memory _courseName,
        string memory _issueDate,
        string memory _expiryDate
    ) public onlyAuthorized {
        require(!certificates[certHash].exists, "Certificate already exists");
        
        certificates[certHash] = Certificate({
            exists: true,
            studentName: _studentName,
            studentId: _studentId,
            courseName: _courseName,
            issueDate: _issueDate,
            expiryDate: _expiryDate,
            issuer: "",
            issuerAddress: msg.sender,
            timestamp: block.timestamp
        });

        certificateCount++;

        emit CertificateIssued(certHash, _studentName, msg.sender, block.timestamp);
    }

    function verifyCertificate(string memory certHash) public view returns (bool) {
        return certificates[certHash].exists;
    }

    function getCertificate(string memory certHash) public view returns (
        bool exists,
        string memory studentName,
        string memory studentId,
        string memory courseName,
        string memory issueDate,
        string memory expiryDate,
        string memory issuer,
        address issuerAddress,
        uint256 timestamp
    ) {
        Certificate memory cert = certificates[certHash];
        return (
            cert.exists,
            cert.studentName,
            cert.studentId,
            cert.courseName,
            cert.issueDate,
            cert.expiryDate,
            cert.issuer,
            cert.issuerAddress,
            cert.timestamp
        );
    }

    function getCertificateCount() public view returns (uint256) {
        return certificateCount;
    }
}